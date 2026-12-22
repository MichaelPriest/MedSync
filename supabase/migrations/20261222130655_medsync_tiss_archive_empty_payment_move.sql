-- Transitional state prevents a restore while Storage cleanup is in flight.
alter table public.medsync_tiss_archive_items drop constraint medsync_tiss_archive_items_arquivo_estado_check;
alter table public.medsync_tiss_archive_items add constraint medsync_tiss_archive_items_arquivo_estado_check
  check (arquivo_estado in ('copiado','movendo','arquivado','restaurado'));
create table public.medsync_tiss_archive_move_claims (
  message_id uuid primary key references public.medsync_tiss_archive_items(message_id),
  claim_token uuid not null,
  source_path text not null,
  claimed_at timestamptz not null default now(),
  finished_at timestamptz
);
alter table public.medsync_tiss_archive_move_claims enable row level security;
revoke all on public.medsync_tiss_archive_move_claims from public,anon,authenticated;
grant select,insert,update on public.medsync_tiss_archive_move_claims to service_role;

create or replace function public.medsync_tiss_archive_hash_guard()
returns trigger language plpgsql security invoker set search_path=''
as $function$
begin
  if exists (select 1 from public.medsync_tiss_archive_items i where i.tenant_id=new.tenant_id
       and i.hash_sha256=new.hash_sha256 and i.arquivo_estado in ('movendo','arquivado'))
  then raise exception 'archive_duplicate_requires_restore' using errcode='23505'; end if;
  return new;
end;
$function$;

-- One explicitly verified, empty PAYMENT demonstrative per transaction.
-- STATUS_PROTOCOLO and ANALISE_CONTA are deliberately excluded, even if copied.
create or replace function public.medsync_tiss_archive_begin_empty_move(
 p_batch_id uuid,p_message jsonb,p_attachment jsonb,p_claim uuid,p_dry_run boolean default true
) returns jsonb language plpgsql security invoker set search_path='' set lock_timeout='2s'
as $function$
declare
 m public.tiss_mensagens_recebidas;
 a public.anexos;
 idx public.medsync_tiss_archive_items;
 b public.medsync_tiss_archive_batches;
 claim public.medsync_tiss_archive_move_claims;
 current_m jsonb; current_a jsonb;
 fk record; referenced boolean;
begin
 m:=jsonb_populate_record(null::public.tiss_mensagens_recebidas,p_message);
 a:=jsonb_populate_record(null::public.anexos,p_attachment);
 if p_claim is null or m.id is null or a.id is null or m.tenant_id is null or m.hash_sha256 !~ '^[0-9a-f]{64}$'
   or m.tipo_mensagem is distinct from 'DEMONSTRATIVO_PAGAMENTO' or m.status_processamento is distinct from 'ignorado'
   or m.origem is distinct from 'webservice' or m.recebido_em>=now()-interval '30 days'
   or m.numero_protocolo is not null or m.numero_demonstrativo is not null or m.conciliacao_id is not null
   or m.erro_processamento is not null or m.metadata->>'classificacao_retorno' is distinct from 'sem_dados'
   or m.metadata->>'coleta_automatica' is distinct from 'true' or m.metadata->>'requer_acao_humana' is distinct from 'false'
   or m.metadata ? 'aplicacao' or m.metadata ? 'clinica_lote_id' or m.metadata->>'contexto'='clinica'
   or m.metadata->>'anexo_id' is distinct from a.id::text
   or m.metadata->'auto_conciliacao'->'conciliacoes' is distinct from '[]'::jsonb
   or m.metadata->'auto_conciliacao'->'criadas' is distinct from '0'::jsonb
   or m.metadata->'auto_conciliacao'->'existentes' is distinct from '0'::jsonb
   or jsonb_typeof(m.metadata->'auto_conciliacao'->'revisao') is distinct from 'array'
   or a.tenant_id is distinct from m.tenant_id or a.storage_path is distinct from m.storage_path
   or a.categoria is distinct from 'xml_tiss_webservice' or a.conciliacao_id is not null or a.guia_tiss_id is not null
   or a.glosa_id is not null or a.recurso_id is not null or a.url is distinct from 'medsync-private://anexos/'||m.storage_path
   or coalesce(a.tamanho,0) not between 1 and 262144
   or m.storage_path !~ ('^'||m.tenant_id::text||'/tiss-auto/[0-9]{4}-[0-9]{2}-[0-9]{2}/'||m.hash_sha256||'\.xml$')
 then return jsonb_build_object('state','ineligible'); end if;
 if exists(select 1 from jsonb_array_elements(m.metadata->'auto_conciliacao'->'revisao') r
      where jsonb_typeof(r)<>'object' or r->'lote' is distinct from 'null'::jsonb
      or r->'protocolo' is distinct from 'null'::jsonb
      or exists(select 1 from jsonb_object_keys(r) k where k not in ('lote','protocolo','motivo')))
 then return jsonb_build_object('state','ineligible'); end if;

 if not pg_try_advisory_xact_lock(hashtextextended(m.tenant_id::text||':'||m.hash_sha256,0))
 then return jsonb_build_object('state','busy'); end if;
 select * into b from public.medsync_tiss_archive_batches where id=p_batch_id and tenant_id=m.tenant_id and kind='demonstrativo_sem_dados';
 if not found or b.verified_at is null or not exists(select 1 from unnest(b.message_ids,b.attachment_ids) p(mid,aid) where p.mid=m.id and p.aid=a.id)
 then return jsonb_build_object('state','manifest_mismatch'); end if;
 select * into idx from public.medsync_tiss_archive_items where message_id=m.id for update;
 if not found or idx.batch_id is distinct from b.id or idx.tenant_id is distinct from m.tenant_id
   or idx.hash_sha256 is distinct from m.hash_sha256 or idx.attachment_id is distinct from a.id
   or idx.tipo_mensagem is distinct from m.tipo_mensagem or idx.status_processamento is distinct from m.status_processamento
 then return jsonb_build_object('state','index_mismatch'); end if;
 if not exists(select 1 from storage.objects where bucket_id='medsync-tiss-archive' and name=b.archive_path and archived_at is null and not is_delete_marker)
 then return jsonb_build_object('state','archive_missing'); end if;
 if idx.arquivo_estado='arquivado' then return jsonb_build_object('state','already_archived'); end if;
 if idx.arquivo_estado='restaurado' then return jsonb_build_object('state','restored_retained'); end if;

 if idx.arquivo_estado='movendo' then
   select * into claim from public.medsync_tiss_archive_move_claims where message_id=m.id for update;
   if not found or claim.finished_at is not null or claim.source_path is distinct from a.storage_path then return jsonb_build_object('state','claim_conflict'); end if;
   -- 15 minutes exceeds the Edge runtime limit. Never let two workers remove the same path.
   if claim.claimed_at>now()-interval '15 minutes' then return jsonb_build_object('state','busy'); end if;
   if exists(select 1 from public.tiss_mensagens_recebidas where id=m.id or (tenant_id=m.tenant_id and hash_sha256=m.hash_sha256))
     or exists(select 1 from public.anexos where id=a.id or storage_path=a.storage_path)
   then return jsonb_build_object('state','source_conflict'); end if;
   if p_dry_run is distinct from false then return jsonb_build_object('state','resume_ready'); end if;
   update public.medsync_tiss_archive_move_claims set claim_token=p_claim,claimed_at=now() where message_id=m.id;
   return jsonb_build_object('state','claimed');
 end if;
 if idx.arquivo_estado<>'copiado' then return jsonb_build_object('state','index_conflict'); end if;

 -- Lock original rows first; an incoming FK reference cannot race the final delete.
 select to_jsonb(t) into current_m from public.tiss_mensagens_recebidas t where t.id=m.id for update;
 select to_jsonb(t) into current_a from public.anexos t where t.id=a.id for update;
 if current_m is distinct from to_jsonb(m) or current_a is distinct from to_jsonb(a)
    or (public.medsync_tiss_archive_restore_rows(p_batch_id,p_message,p_attachment,true)->>'state') is distinct from 'already_present'
 then return jsonb_build_object('state','source_changed'); end if;

 -- Dynamic introspection prevents new FK ON DELETE CASCADE relationships from being missed.
 for fk in select co.conrelid::regclass as relation,co.confrelid,co.conkey,co.confkey,
      src.attname as source_column,dst.attname as target_column
      from pg_constraint co
      left join pg_attribute src on src.attrelid=co.conrelid and src.attnum=co.conkey[1]
      left join pg_attribute dst on dst.attrelid=co.confrelid and dst.attnum=co.confkey[1]
      where co.contype='f' and co.confrelid in ('public.tiss_mensagens_recebidas'::regclass,'public.anexos'::regclass)
 loop
   if cardinality(fk.conkey)<>1 or cardinality(fk.confkey)<>1 or fk.target_column<>'id'
   then return jsonb_build_object('state','unknown_fk'); end if;
   execute format('select exists(select 1 from %s where %I=$1)',fk.relation,fk.source_column)
      into referenced using case when fk.confrelid='public.tiss_mensagens_recebidas'::regclass then m.id else a.id end;
   if referenced then return jsonb_build_object('state','linked_fk'); end if;
 end loop;
 if exists(select 1 from public.tiss_email_notificacoes e where m.id=any(e.tiss_mensagem_ids))
  or exists(select 1 from public.tiss_mensagens_recebidas t where t.id<>m.id and (
    t.storage_path=m.storage_path or t.metadata->>'anexo_id'=a.id::text or
    t.metadata->>'demonstrativo_vazio_mensagem_id'=m.id::text))
  or exists(select 1 from public.anexos t where t.id<>a.id and (t.storage_path=a.storage_path or t.url=a.url))
  or exists(select 1 from public.clinica_anexos where storage_path=a.storage_path)
  or exists(select 1 from public.clinica_assinaturas_digitais where storage_path=a.storage_path)
  or exists(select 1 from public.clinica_financeiro_movimentos where comprovante_storage_path=a.storage_path)
  or exists(select 1 from public.clinica_lote_xml_versoes where storage_path=a.storage_path)
  or exists(select 1 from public.clinica_paciente_documentos where storage_path=a.storage_path)
  or exists(select 1 from public.clinica_profissional_documentos where storage_path=a.storage_path)
 then return jsonb_build_object('state','linked'); end if;
 -- Storage is read-only here. Reject versioned, missing, or ambiguous objects.
 if (select count(*) from storage.objects where bucket_id='anexos' and name=a.storage_path)<>1
   or not exists(select 1 from storage.objects where bucket_id='anexos' and name=a.storage_path
      and archived_at is null and not is_delete_marker and not is_versioned and metadata->>'size'=a.tamanho::text)
 then return jsonb_build_object('state','storage_conflict'); end if;
 if p_dry_run is distinct from false then return jsonb_build_object('state','ready'); end if;
 -- State flip + both deletes are atomic. Archive read is still available while moving.
 insert into public.medsync_tiss_archive_move_claims(message_id,claim_token,source_path) values(m.id,p_claim,a.storage_path);
 update public.medsync_tiss_archive_items set arquivo_estado='movendo' where message_id=m.id;
 delete from public.tiss_mensagens_recebidas where id=m.id;
 delete from public.anexos where id=a.id;
 return jsonb_build_object('state','claimed');
end;
$function$;
revoke all on function public.medsync_tiss_archive_begin_empty_move(uuid,jsonb,jsonb,uuid,boolean) from public,anon,authenticated;
grant execute on function public.medsync_tiss_archive_begin_empty_move(uuid,jsonb,jsonb,uuid,boolean) to service_role;

-- Only the claim holder can finalize after the Storage API confirms removal.
create or replace function public.medsync_tiss_archive_finish_empty_move(p_batch_id uuid,p_message_id uuid,p_claim uuid,p_path text)
returns jsonb language plpgsql security invoker set search_path='' set lock_timeout='2s'
as $function$
declare idx public.medsync_tiss_archive_items; claim public.medsync_tiss_archive_move_claims;
begin
 select * into idx from public.medsync_tiss_archive_items where message_id=p_message_id;
 if not found or idx.batch_id is distinct from p_batch_id then return jsonb_build_object('state','index_mismatch'); end if;
 if not pg_try_advisory_xact_lock(hashtextextended(idx.tenant_id::text||':'||idx.hash_sha256,0))
 then return jsonb_build_object('state','busy'); end if;
 select * into idx from public.medsync_tiss_archive_items where message_id=p_message_id for update;
 select * into claim from public.medsync_tiss_archive_move_claims where message_id=p_message_id for update;
 if not found or claim.claim_token is distinct from p_claim or idx.arquivo_estado<>'movendo'
    or claim.claimed_at<now()-interval '15 minutes' or claim.finished_at is not null or claim.source_path is distinct from p_path
    or p_path !~ ('^'||idx.tenant_id::text||'/tiss-auto/[0-9]{4}-[0-9]{2}-[0-9]{2}/'||idx.hash_sha256||'\.xml$')
 then return jsonb_build_object('state','claim_conflict'); end if;
 if exists(select 1 from storage.objects where bucket_id='anexos' and name=p_path)
  or exists(select 1 from public.tiss_mensagens_recebidas where id=p_message_id or (tenant_id=idx.tenant_id and hash_sha256=idx.hash_sha256))
  or exists(select 1 from public.anexos where id=idx.attachment_id or storage_path=p_path)
 then return jsonb_build_object('state','source_conflict'); end if;
 update public.medsync_tiss_archive_move_claims set finished_at=now() where message_id=p_message_id;
 update public.medsync_tiss_archive_items set arquivo_estado='arquivado' where message_id=p_message_id;
 return jsonb_build_object('state','archived');
end;
$function$;
revoke all on function public.medsync_tiss_archive_finish_empty_move(uuid,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.medsync_tiss_archive_finish_empty_move(uuid,uuid,uuid,text) to service_role;


