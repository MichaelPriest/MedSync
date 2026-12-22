-- Bounded, all-or-nothing movement of verified empty payment returns.
-- No SQL changes to storage.objects; a separate Storage API phase removes exact claimed originals.
create or replace function public.medsync_tiss_archive_begin_empty_batch(
 p_batch_id uuid,p_items jsonb,p_claim uuid,p_dry_run boolean default true
) returns jsonb language plpgsql security invoker set search_path='' set lock_timeout='2s' set statement_timeout='90s'
as $function$
declare
 m public.tiss_mensagens_recebidas; a public.anexos; idx public.medsync_tiss_archive_items;
 b public.medsync_tiss_archive_batches; e jsonb; current_m jsonb; current_a jsonb;
 mids uuid[]:='{}'; aids uuid[]:='{}'; hashes text[]:='{}'; paths text[]:='{}'; urls text[]:='{}';
 mt text[]; att_text text[]; tokens text[];
 fk record; ref record; referenced boolean;
 n integer; moved integer;
begin
 if p_claim is null or jsonb_typeof(p_items) is distinct from 'array' then return jsonb_build_object('state','invalid_batch'); end if;
 n:=jsonb_array_length(p_items);
 if n not between 1 and 40 then return jsonb_build_object('state','invalid_batch'); end if;
 select * into b from public.medsync_tiss_archive_batches where id=p_batch_id and kind='demonstrativo_sem_dados';
 if not found or b.verified_at is null or not exists(select 1 from storage.objects where bucket_id='medsync-tiss-archive' and name=b.archive_path
     and archived_at is null and not is_delete_marker and metadata->>'size'=b.compressed_bytes::text)
 then return jsonb_build_object('state','archive_missing'); end if;
 -- Stable lock ordering; every row must pass the same invariant as individual movement.
 for e in select value from jsonb_array_elements(p_items) order by value->'message'->>'id' loop
  m:=jsonb_populate_record(null::public.tiss_mensagens_recebidas,e->'message');
  a:=jsonb_populate_record(null::public.anexos,e->'attachment');
  if m.id=any(mids) or a.id=any(aids) or m.hash_sha256=any(hashes) or m.storage_path=any(paths)
  then return jsonb_build_object('state','duplicate_item'); end if;
 if m.id is null or a.id is null or m.tenant_id is null or m.hash_sha256 !~ '^[0-9a-f]{64}$'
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
 if b.tenant_id is distinct from m.tenant_id or not exists(select 1 from unnest(b.message_ids,b.attachment_ids) p(mid,aid) where p.mid=m.id and p.aid=a.id)
 then return jsonb_build_object('state','manifest_mismatch'); end if;
 select * into idx from public.medsync_tiss_archive_items where message_id=m.id for update;
 if not found or idx.batch_id is distinct from b.id or idx.tenant_id is distinct from m.tenant_id
   or idx.hash_sha256 is distinct from m.hash_sha256 or idx.attachment_id is distinct from a.id
   or idx.tipo_mensagem is distinct from m.tipo_mensagem or idx.status_processamento is distinct from m.status_processamento
 then return jsonb_build_object('state','index_mismatch'); end if;
 if idx.arquivo_estado is distinct from 'copiado' then return jsonb_build_object('state','index_conflict'); end if;
 -- Lock original rows first; an incoming FK reference cannot race the final delete.
 select to_jsonb(t) into current_m from public.tiss_mensagens_recebidas t where t.id=m.id for update;
 select to_jsonb(t) into current_a from public.anexos t where t.id=a.id for update;
 if current_m is distinct from to_jsonb(m) or current_a is distinct from to_jsonb(a)
    or (public.medsync_tiss_archive_restore_rows(p_batch_id,e->'message',e->'attachment',true)->>'state') is distinct from 'already_present'
 then return jsonb_build_object('state','source_changed'); end if;

 -- Storage is read-only here. Reject versioned, missing, or ambiguous objects.
 if (select count(*) from storage.objects where bucket_id='anexos' and name=a.storage_path)<>1
   or not exists(select 1 from storage.objects where bucket_id='anexos' and name=a.storage_path
      and archived_at is null and not is_delete_marker and not is_versioned and metadata->>'size'=a.tamanho::text)
 then return jsonb_build_object('state','storage_conflict'); end if;
 mids:=array_append(mids,m.id); aids:=array_append(aids,a.id); hashes:=array_append(hashes,m.hash_sha256);
 paths:=array_append(paths,m.storage_path); urls:=array_append(urls,a.url);
 end loop;
 mt:=array(select unnest(mids)::text); att_text:=array(select unnest(aids)::text); tokens:=mt||att_text||hashes;
 -- A newly introduced FK must also be checked, including cascades.
 for fk in select co.conrelid::regclass as relation,co.confrelid,co.conkey,co.confkey,
      src.attname as source_column,dst.attname as target_column
      from pg_constraint co
      left join pg_attribute src on src.attrelid=co.conrelid and src.attnum=co.conkey[1]
      left join pg_attribute dst on dst.attrelid=co.confrelid and dst.attnum=co.confkey[1]
      where co.contype='f' and co.confrelid in ('public.tiss_mensagens_recebidas'::regclass,'public.anexos'::regclass)
 loop
   if cardinality(fk.conkey)<>1 or cardinality(fk.confkey)<>1 or fk.target_column<>'id'
   then return jsonb_build_object('state','unknown_fk'); end if;
   execute format('select exists(select 1 from %s where %I=any($1))',fk.relation,fk.source_column)
      into referenced using case when fk.confrelid='public.tiss_mensagens_recebidas'::regclass then mids else aids end;
   if referenced then return jsonb_build_object('state','linked_fk'); end if;
 end loop;
 -- Search exact operational paths and known metadata references in one pass.
 if exists(select 1 from public.tiss_email_notificacoes e where e.tiss_mensagem_ids && mids)
 or exists(select 1 from public.tiss_mensagens_recebidas t where
  (t.storage_path=any(paths) and (array_position(mids,t.id) is null or t.storage_path is distinct from paths[array_position(mids,t.id)]))
  or (t.metadata->>'anexo_id'=any(att_text) and (array_position(mids,t.id) is null or t.metadata->>'anexo_id' is distinct from att_text[array_position(mids,t.id)]))
  or t.metadata->>'demonstrativo_vazio_mensagem_id'=any(mt))
 or exists(select 1 from public.anexos t where
  (t.storage_path=any(paths) and (array_position(aids,t.id) is null or t.storage_path is distinct from paths[array_position(aids,t.id)]))
  or (t.url=any(urls) and (array_position(aids,t.id) is null or t.url is distinct from urls[array_position(aids,t.id)])))
 or exists(select 1 from public.clinica_anexos where storage_path=any(paths))
 or exists(select 1 from public.clinica_assinaturas_digitais where storage_path=any(paths))
 or exists(select 1 from public.clinica_financeiro_movimentos where comprovante_storage_path=any(paths))
 or exists(select 1 from public.clinica_lote_xml_versoes where storage_path=any(paths))
 or exists(select 1 from public.clinica_paciente_documentos where storage_path=any(paths))
 or exists(select 1 from public.clinica_profissional_documentos where storage_path=any(paths))
 then return jsonb_build_object('state','linked'); end if;
 -- Scan UUID and SHA-256 tokens once instead of scanning the same table for each candidate.
 -- The own identifiers of each source row are allowed; links to DIFFERENT candidates are not.
 if exists(select 1 from public.tiss_mensagens_recebidas t
  cross join lateral regexp_matches(t.metadata::text,'[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|[0-9a-fA-F]{64}','g') x(v)
  where lower(v[1])=any(tokens) and
   (array_position(mids,t.id) is null or lower(v[1])<>all(array[mt[array_position(mids,t.id)],att_text[array_position(mids,t.id)],hashes[array_position(mids,t.id)]])))
 or exists(select 1 from public.anexos t
  cross join lateral regexp_matches(t.metadata::text,'[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|[0-9a-fA-F]{64}','g') x(v)
  where lower(v[1])=any(tokens) and
   (array_position(aids,t.id) is null or lower(v[1])<>all(array[mt[array_position(aids,t.id)],att_text[array_position(aids,t.id)],hashes[array_position(aids,t.id)]])))
 then return jsonb_build_object('state','linked_metadata'); end if;
 -- Additional clinical and financial metadata; fixed identifiers, bound values only.
 for ref in select * from (values
  ('guias_tiss','metadata,demonstrativo_pagamento,historico_pagamentos,itens_processados'),
  ('conciliacoes','metadata,historico_pagamentos'),('demonstrativos_importados','metadata'),
  ('glosas','metadata'),('recursos','metadata'),('notificacoes','metadata'),
  ('clinica_lotes_tiss','metadata,resposta_tiss'),('clinica_guias_tiss','resposta_tiss,campos_tiss,snapshot_regulatorio'),
  ('clinica_anexos','metadata'),('clinica_financeiro_movimentos','metadata'),('clinica_financeiro_titulos','metadata'),
  ('tiss_lotes_faturamento','metadata'),('tiss_email_notificacoes','conciliacao_fingerprints,provider_message_ids'),
  ('clinica_tiss_operacoes','recibo,referencia'),('clinica_tiss_operacao_recibos','recibo'),
  ('clinica_autorizacoes_tiss','resposta,solicitacao'),('clinica_tiss_autorizacao_envios','referencia,retorno'),
  ('clinica_financeiro_auditoria','antes,depois'),('recurso_instancia_eventos','dados')
 ) x(table_name,columns)
 loop
  execute format('select exists(select 1 from public.%I t cross join lateral regexp_matches(concat_ws('' '',%s),$2,''g'') x(v) where lower(v[1])=any($1))',
    ref.table_name,(select string_agg(format('t.%I::text',col),',') from unnest(string_to_array(ref.columns,',')) col))
   into referenced using tokens,'[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}|[0-9a-fA-F]{64}';
  if referenced then return jsonb_build_object('state','linked_metadata','relation',ref.table_name); end if;
 end loop;
 if p_dry_run is distinct from false then return jsonb_build_object('state','ready','item_count',n); end if;
 -- No partial move: if anything fails, the entire SQL transaction rolls back.
 insert into public.medsync_tiss_archive_move_claims(message_id,claim_token,source_path)
 select mid,p_claim,path from unnest(mids,paths) x(mid,path);
 update public.medsync_tiss_archive_items set arquivo_estado='movendo' where message_id=any(mids);
 get diagnostics moved=row_count;
 if moved<>n then raise exception 'archive_batch_index_mismatch'; end if;
 delete from public.tiss_mensagens_recebidas where id=any(mids);
 get diagnostics moved=row_count;
 if moved<>n then raise exception 'archive_batch_message_mismatch'; end if;
 delete from public.anexos where id=any(aids);
 get diagnostics moved=row_count;
 if moved<>n then raise exception 'archive_batch_attachment_mismatch'; end if;
 return jsonb_build_object('state','claimed','item_count',n);
end;
$function$;
revoke all on function public.medsync_tiss_archive_begin_empty_batch(uuid,jsonb,uuid,boolean) from public,anon,authenticated;
grant execute on function public.medsync_tiss_archive_begin_empty_batch(uuid,jsonb,uuid,boolean) to service_role;
