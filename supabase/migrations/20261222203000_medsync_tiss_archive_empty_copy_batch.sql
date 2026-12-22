-- Register an explicitly verified empty-payment bundle atomically. No originals modified.
create or replace function public.medsync_tiss_archive_register_empty_copy(p_manifest jsonb,p_items jsonb)
returns jsonb language plpgsql security invoker set search_path='' set lock_timeout='2s'
as $function$
declare b public.medsync_tiss_archive_batches; e jsonb; m public.tiss_mensagens_recebidas; a public.anexos;
 current_m jsonb; current_a jsonb; pos integer:=0;
begin
 b:=jsonb_populate_record(null::public.medsync_tiss_archive_batches,p_manifest);
 if b.kind is distinct from 'demonstrativo_sem_dados' or b.verified_at is null or b.item_count not between 1 and 40
 or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items)<>b.item_count
 or b.archive_path is distinct from b.tenant_id::text||'/demonstrativo_sem_dados/'||b.id::text||'.json.gz'
 or not exists(select 1 from storage.objects where bucket_id='medsync-tiss-archive' and name=b.archive_path
  and archived_at is null and not is_delete_marker and metadata->>'size'=b.compressed_bytes::text)
 then raise exception 'invalid_archive_manifest'; end if;
 insert into public.medsync_tiss_archive_batches(id,tenant_id,kind,archive_path,archive_sha256,payload_sha256,
  message_ids,attachment_ids,item_count,source_xml_bytes,uncompressed_bytes,compressed_bytes,verified_at)
 values(b.id,b.tenant_id,b.kind,b.archive_path,b.archive_sha256,b.payload_sha256,b.message_ids,b.attachment_ids,
  b.item_count,b.source_xml_bytes,b.uncompressed_bytes,b.compressed_bytes,b.verified_at);
 for e in select value from jsonb_array_elements(p_items) loop
  pos:=pos+1;
  m:=jsonb_populate_record(null::public.tiss_mensagens_recebidas,e->'message');
  a:=jsonb_populate_record(null::public.anexos,e->'attachment');
  if m.id is distinct from b.message_ids[pos] or a.id is distinct from b.attachment_ids[pos]
   or m.tenant_id is distinct from b.tenant_id or a.tenant_id is distinct from b.tenant_id
   or m.tipo_mensagem is distinct from 'DEMONSTRATIVO_PAGAMENTO' or m.status_processamento is distinct from 'ignorado'
   or m.origem is distinct from 'webservice' or m.recebido_em>=now()-interval '30 days'
   or m.numero_protocolo is not null or m.numero_demonstrativo is not null or m.conciliacao_id is not null or m.erro_processamento is not null
   or m.metadata->>'classificacao_retorno' is distinct from 'sem_dados'
   or m.metadata->>'coleta_automatica' is distinct from 'true' or m.metadata->>'requer_acao_humana' is distinct from 'false'
   or m.metadata ?| array['aplicacao','clinica_lote_id'] or m.metadata->>'contexto'='clinica'
   or m.metadata->>'anexo_id' is distinct from a.id::text or m.storage_path is distinct from a.storage_path
   or a.categoria is distinct from 'xml_tiss_webservice' or a.conciliacao_id is not null or a.guia_tiss_id is not null
   or a.glosa_id is not null or a.recurso_id is not null or a.url is distinct from 'medsync-private://anexos/'||m.storage_path
   or coalesce(a.tamanho,0) not between 1 and 262144
   or m.storage_path !~ ('^'||m.tenant_id::text||'/tiss-auto/[0-9]{4}-[0-9]{2}-[0-9]{2}/'||m.hash_sha256||'\.xml$')
   or m.metadata->'auto_conciliacao'->'conciliacoes' is distinct from '[]'::jsonb
   or m.metadata->'auto_conciliacao'->'criadas' is distinct from '0'::jsonb
   or m.metadata->'auto_conciliacao'->'existentes' is distinct from '0'::jsonb
   or jsonb_typeof(m.metadata->'auto_conciliacao'->'revisao') is distinct from 'array'
   then raise exception 'ineligible_archive_item'; end if;
  if exists(select 1 from jsonb_array_elements(m.metadata->'auto_conciliacao'->'revisao') r
      where jsonb_typeof(r)<>'object' or r->'lote' is distinct from 'null'::jsonb
      or r->'protocolo' is distinct from 'null'::jsonb
      or exists(select 1 from jsonb_object_keys(r) k where k not in ('lote','protocolo','motivo')))
   then raise exception 'ineligible_archive_item'; end if;
  select to_jsonb(t) into current_m from public.tiss_mensagens_recebidas t where t.id=m.id for share;
  select to_jsonb(t) into current_a from public.anexos t where t.id=a.id for share;
  if current_m is distinct from to_jsonb(m) or current_a is distinct from to_jsonb(a)
   then raise exception 'archive_source_changed'; end if;
  -- Unique message/hash index rejects overlap and rolls back the entire manifest.
  insert into public.medsync_tiss_archive_items(message_id,tenant_id,batch_id,attachment_id,convenio_id,tipo_mensagem,
   status_processamento,versao_tiss,numero_protocolo,numero_demonstrativo,hash_sha256,recebido_em,processado_em,classificacao_retorno)
  values(m.id,m.tenant_id,b.id,a.id,m.convenio_id,m.tipo_mensagem,m.status_processamento,m.versao_tiss,
   m.numero_protocolo,m.numero_demonstrativo,m.hash_sha256,m.recebido_em,m.processado_em,m.metadata->>'classificacao_retorno');
 end loop;
 return jsonb_build_object('state','registered','item_count',pos);
end;
$function$;
revoke all on function public.medsync_tiss_archive_register_empty_copy(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.medsync_tiss_archive_register_empty_copy(jsonb,jsonb) to service_role;
