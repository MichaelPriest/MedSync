-- Historical recovery remains disabled for any item that has not been moved.
-- The caller must verify the private gzip and original XML bytes before calling.
create or replace function public.medsync_tiss_archive_restore_rows(
  p_batch_id uuid, p_message jsonb, p_attachment jsonb, p_dry_run boolean default true
) returns jsonb
language plpgsql security invoker set search_path = ''
as $function$
declare
  m public.tiss_mensagens_recebidas;
  a public.anexos;
  idx public.medsync_tiss_archive_items;
  b public.medsync_tiss_archive_batches;
  current_m jsonb;
  current_a jsonb;
  normalized_m jsonb;
  normalized_a jsonb;
begin
  m := jsonb_populate_record(null::public.tiss_mensagens_recebidas, p_message);
  a := jsonb_populate_record(null::public.anexos, p_attachment);
  normalized_m := to_jsonb(m);
  normalized_a := to_jsonb(a);
  if m.id is null or a.id is null or m.tenant_id is null or m.hash_sha256 is null
     or a.tenant_id is distinct from m.tenant_id or a.storage_path is distinct from m.storage_path
     or m.metadata->>'anexo_id' is distinct from a.id::text
     or m.conciliacao_id is not null or a.conciliacao_id is not null or a.guia_tiss_id is not null
     or a.glosa_id is not null or a.recurso_id is not null
     or m.metadata->>'coleta_automatica' is distinct from 'true'
     or m.metadata->>'requer_acao_humana' is distinct from 'false'
     or m.erro_processamento is not null
     or a.categoria is distinct from 'xml_tiss_webservice'
     or m.storage_path not like m.tenant_id::text || '/tiss-auto/%/' || m.hash_sha256 || '.xml'
     or a.url is distinct from 'medsync-private://anexos/' || m.storage_path
     or not ((m.tipo_mensagem='STATUS_PROTOCOLO' and m.status_processamento='processado')
       or (m.tipo_mensagem in ('DEMONSTRATIVO_ANALISE_CONTA','DEMONSTRATIVO_PAGAMENTO') and m.status_processamento='ignorado'
       and m.metadata->>'classificacao_retorno'='sem_dados'))
  then raise exception 'archive_restore_invalid_item'; end if;
  -- Fail closed on schema drift: require every original column, reject unknown fields.
  if (select array_agg(k order by k) from jsonb_object_keys(p_message) k)
       is distinct from (select array_agg(k order by k) from jsonb_object_keys(normalized_m) k)
    or (select array_agg(k order by k) from jsonb_object_keys(p_attachment) k)
       is distinct from (select array_agg(k order by k) from jsonb_object_keys(normalized_a) k)
  then raise exception 'archive_restore_schema_changed'; end if;

  select * into b from public.medsync_tiss_archive_batches where id=p_batch_id and tenant_id=m.tenant_id;
  if not found or b.verified_at is null or not exists (
      select 1 from unnest(b.message_ids,b.attachment_ids) x(mid,aid)
      where x.mid=m.id and x.aid=a.id
  ) then raise exception 'archive_restore_manifest_mismatch'; end if;

  -- Future archive moves must use this same transaction-level lock.
  perform pg_advisory_xact_lock(hashtextextended(m.tenant_id::text || ':' || m.hash_sha256,0));
  select * into idx from public.medsync_tiss_archive_items where message_id=m.id for update;
  if not found or idx.batch_id is distinct from b.id or idx.tenant_id is distinct from m.tenant_id
      or idx.attachment_id is distinct from a.id or idx.hash_sha256 is distinct from m.hash_sha256
      or idx.tipo_mensagem is distinct from m.tipo_mensagem or idx.status_processamento is distinct from m.status_processamento
  then raise exception 'archive_restore_index_mismatch'; end if;

  select to_jsonb(t) into current_m from public.tiss_mensagens_recebidas t where t.id=m.id;
  select to_jsonb(t) into current_a from public.anexos t where t.id=a.id;
  if current_m is not null and current_a is not null
     and current_m=normalized_m and current_a=normalized_a
     and idx.arquivo_estado in ('copiado','restaurado')
  then return jsonb_build_object('state','already_present','message_id',m.id); end if;
  if idx.arquivo_estado <> 'arquivado' or current_m is not null or current_a is not null
    or exists(select 1 from public.tiss_mensagens_recebidas t where t.tenant_id=m.tenant_id and t.hash_sha256=m.hash_sha256)
    or exists(select 1 from public.anexos t where t.tenant_id=m.tenant_id and t.storage_path=m.storage_path)
  then return jsonb_build_object('state','conflict','message_id',m.id); end if;
  if p_dry_run is distinct from false then
    return jsonb_build_object('state','ready','message_id',m.id);
  end if;

  -- Existing IDs and status are preserved; never enqueue or rerun a financial action.
  -- Update the archive state in the same transaction, before the duplicate guard.
  update public.medsync_tiss_archive_items set arquivo_estado='restaurado' where message_id=m.id;
  insert into public.anexos select * from jsonb_populate_record(null::public.anexos,p_attachment);
  insert into public.tiss_mensagens_recebidas select * from jsonb_populate_record(null::public.tiss_mensagens_recebidas,p_message);
  if (select to_jsonb(t) from public.anexos t where t.id=a.id) is distinct from normalized_a
    or (select to_jsonb(t) from public.tiss_mensagens_recebidas t where t.id=m.id) is distinct from normalized_m
  then raise exception 'archive_restore_row_mismatch'; end if;
  return jsonb_build_object('state','restored','message_id',m.id);
end;
$function$;
revoke all on function public.medsync_tiss_archive_restore_rows(uuid,jsonb,jsonb,boolean) from public, anon, authenticated;
grant execute on function public.medsync_tiss_archive_restore_rows(uuid,jsonb,jsonb,boolean) to service_role;

-- A legacy ingestion route must not silently recreate an archived hash.
create or replace function public.medsync_tiss_archive_hash_guard()
returns trigger language plpgsql security invoker set search_path=''
as $function$
begin
  if exists (select 1 from public.medsync_tiss_archive_items i where i.tenant_id=new.tenant_id
       and i.hash_sha256=new.hash_sha256 and i.arquivo_estado='arquivado')
  then raise exception 'archive_duplicate_requires_restore' using errcode='23505'; end if;
  return new;
end;
$function$;
revoke all on function public.medsync_tiss_archive_hash_guard() from public, anon, authenticated;
drop trigger if exists medsync_tiss_archive_hash_guard on public.tiss_mensagens_recebidas;
create trigger medsync_tiss_archive_hash_guard before insert on public.tiss_mensagens_recebidas
for each row execute function public.medsync_tiss_archive_hash_guard();
