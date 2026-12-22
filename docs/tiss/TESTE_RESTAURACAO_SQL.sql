-- Execute independently only after the recovery migration and one verified
-- status candidate exist. All synthetic rows are rolled back by savepoint.
do $test$
declare
 v_tenant uuid; v_convenio uuid;
 v_msg uuid:=gen_random_uuid(); v_att uuid:=gen_random_uuid(); v_batch uuid:=gen_random_uuid();
 v_hash text:=encode(sha256(convert_to(v_msg::text,'UTF8')),'hex');
 v_path text; m jsonb; att jsonb; r jsonb; now_ timestamptz:=now();
begin
 begin
  select tenant_id,convenio_id into v_tenant,v_convenio from public.medsync_tiss_archive_items where tipo_mensagem='STATUS_PROTOCOLO' limit 1;
  v_path:=v_tenant::text||'/tiss-auto/2026-01-01/'||v_hash||'.xml';
  m:=to_jsonb(jsonb_populate_record(null::public.tiss_mensagens_recebidas,jsonb_build_object(
    'id',v_msg,'tenant_id',v_tenant,'convenio_id',v_convenio,'origem','webservice','tipo_mensagem','STATUS_PROTOCOLO',
    'versao_tiss','4.02.00','hash_sha256',v_hash,'storage_path',v_path,'status_processamento','processado','tentativas',1,
    'recebido_em',now_,'processado_em',now_,'created_at',now_,'updated_at',now_,
    'metadata',jsonb_build_object('anexo_id',v_att,'coleta_automatica',true,'requer_acao_humana',false))));
  att:=to_jsonb(jsonb_populate_record(null::public.anexos,jsonb_build_object(
     'id',v_att,'tenant_id',v_tenant,'categoria','xml_tiss_webservice','nome','synthetic-test.xml',
     'url','medsync-private://anexos/'||v_path,'tipo','application/xml','tamanho',1,'created_at',now_,'updated_at',now_,
     'storage_path',v_path,'metadata','{}'::jsonb)));
  insert into public.medsync_tiss_archive_batches(id,tenant_id,kind,archive_path,archive_sha256,payload_sha256,message_ids,attachment_ids,item_count,source_xml_bytes,uncompressed_bytes,compressed_bytes,verified_at)
    values(v_batch,v_tenant,'status_processado',v_tenant::text||'/synthetic-rollback/'||v_batch::text,v_hash,v_hash,array[v_msg],array[v_att],1,1,1,1,now_);
  insert into public.medsync_tiss_archive_items(message_id,tenant_id,batch_id,attachment_id,convenio_id,tipo_mensagem,status_processamento,hash_sha256,recebido_em,arquivo_estado)
    values(v_msg,v_tenant,v_batch,v_att,v_convenio,'STATUS_PROTOCOLO','processado',v_hash,now_,'arquivado');
  begin
    insert into public.tiss_mensagens_recebidas select * from jsonb_populate_record(null::public.tiss_mensagens_recebidas,m);
    raise exception 'guard_not_enforced';
  exception when unique_violation then
    if SQLERRM <> 'archive_duplicate_requires_restore' then raise; end if;
  end;
  r:=public.medsync_tiss_archive_restore_rows(v_batch,m,att,true);
  if r->>'state' is distinct from 'ready' then raise exception 'dry_run_failed'; end if;
  r:=public.medsync_tiss_archive_restore_rows(v_batch,m,att,false);
  if r->>'state' is distinct from 'restored' then raise exception 'restore_failed'; end if;
  r:=public.medsync_tiss_archive_restore_rows(v_batch,m,att,false);
  if r->>'state' is distinct from 'already_present' then raise exception 'idempotence_failed'; end if;
  -- Intentional exception rolls back the entire synthetic fixture, including all inserts.
  raise exception using errcode='ZZ001',message='rollback_verified_synthetic_fixture';
 exception when sqlstate 'ZZ001' then
  null;
 end;
 if exists(select 1 from public.tiss_mensagens_recebidas where id=v_msg)
   or exists(select 1 from public.anexos where id=v_att)
   or exists(select 1 from public.medsync_tiss_archive_batches where id=v_batch)
   or exists(select 1 from public.medsync_tiss_archive_items where message_id=v_msg)
 then raise exception 'synthetic_fixture_not_rolled_back'; end if;
end
$test$;
