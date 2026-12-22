-- One finite maintenance run, initiated explicitly by postgres, with at most 400
-- candidates in groups of 40. No business transaction, provider action or direct
-- deletion. The existing copy/move handlers perform all checks. No schedule is
-- created by this migration itself.
create table private.medsync_tiss_archive_maintenance (
 run_id uuid not null,
 ordinal integer not null check(ordinal between 1 and 10),
 project_url text not null check(project_url ~ '^https://[a-z0-9]{20}\.supabase\.co$'),
 message_ids uuid[] not null check(cardinality(message_ids) between 1 and 40),
 state text not null default 'queued' check(state in ('queued','copying','moving','complete','blocked')),
 batch_id uuid,
 request_id bigint,
 failure_code text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(run_id,ordinal)
);
alter table private.medsync_tiss_archive_maintenance enable row level security;
revoke all on private.medsync_tiss_archive_maintenance from public,anon,authenticated,service_role;

create or replace function private.medsync_tiss_archive_maintenance_tick(p_run uuid)
returns jsonb language plpgsql security invoker set search_path='' set statement_timeout='20s' set lock_timeout='2s'
as $function$
declare q private.medsync_tiss_archive_maintenance; response record; result jsonb;
 job_name text:='medsync-tiss-archive-'||p_run::text; req bigint; failure text; n integer; actual integer;
begin
 if not pg_try_advisory_xact_lock(hashtextextended(job_name,0)) then return jsonb_build_object('state','busy'); end if;
 if not exists(select 1 from private.medsync_tiss_archive_maintenance where run_id=p_run) then return jsonb_build_object('state','unknown_run'); end if;
 if exists(select 1 from private.medsync_tiss_archive_maintenance where run_id=p_run and state='blocked') then
  if exists(select 1 from cron.job where jobname=job_name) then perform cron.unschedule(job_name); end if;
  return jsonb_build_object('state','blocked');
 end if;
 select * into q from private.medsync_tiss_archive_maintenance where run_id=p_run and state in ('copying','moving') order by ordinal limit 1 for update;
 if found then
  n:=cardinality(q.message_ids);
  select status_code,timed_out,content into response from net._http_response where id=q.request_id;
  if not found then
   if q.updated_at>now()-interval '6 minutes' then return jsonb_build_object('state','waiting','ordinal',q.ordinal); end if;
   failure:='response_timeout';
  elsif response.timed_out or response.status_code is distinct from 200 then failure:='http_failed';
  else
   result:=response.content::jsonb;
   if result->'success' is distinct from 'true'::jsonb then failure:='edge_failed';
   elsif q.state='copying' then
    -- Never move a different or partial manifest, even if the endpoint returned success.
    if result->>'item_count' is distinct from n::text or not exists(
     select 1 from public.medsync_tiss_archive_batches b where b.id=(result->>'batch_id')::uuid
       and b.kind='demonstrativo_sem_dados' and b.verified_at is not null
       and b.item_count=n and b.message_ids @> q.message_ids and b.message_ids <@ q.message_ids)
    then failure:='copy_manifest_mismatch';
    else
     q.batch_id:=(result->>'batch_id')::uuid;
     select count(*) into actual from public.medsync_tiss_archive_items i where i.batch_id=q.batch_id and i.message_id=any(q.message_ids) and i.arquivo_estado='copiado';
     if actual<>n then failure:='copy_index_mismatch';
     elsif q.created_at<now()-interval '3 hours' then failure:='deadline';
     elsif exists(select 1 from public.medsync_tiss_archive_items where arquivo_estado='movendo') then failure:='pending_archive_cleanup';
     elsif not exists(select 1 from cron.job where active and position(q.project_url||'/' in command)>0) then failure:='project_unverified';
     else
      req:=net.http_post(url:=q.project_url||'/functions/v1/tiss-archive-pilot',
       headers:=jsonb_build_object('Content-Type','application/json','x-medsync-sync-key',(select secret from private.tiss_sync_secret limit 1)),
       body:=jsonb_build_object('mode','move_empty_batch','batch_id',q.batch_id,'message_ids',to_jsonb(q.message_ids)),timeout_milliseconds:=145000);
      update private.medsync_tiss_archive_maintenance set state='moving',batch_id=q.batch_id,request_id=req,updated_at=now() where run_id=p_run and ordinal=q.ordinal;
      return jsonb_build_object('state','moving','ordinal',q.ordinal,'count',n);
     end if;
    end if;
   elsif q.state='moving' then
    if result->>'state' is distinct from 'archived' or result->>'archived' is distinct from n::text
      or result->>'pending' is distinct from '0' or result->>'batch_id' is distinct from q.batch_id::text
    then failure:='move_not_complete';
    else
     select count(*) into actual from public.medsync_tiss_archive_items i
      join public.medsync_tiss_archive_move_claims c on c.message_id=i.message_id
      join public.medsync_tiss_archive_batches b on b.id=i.batch_id
      where i.batch_id=q.batch_id and i.message_id=any(q.message_ids) and i.arquivo_estado='arquivado' and c.finished_at is not null
       and not exists(select 1 from public.tiss_mensagens_recebidas m where m.id=i.message_id)
       and not exists(select 1 from public.anexos a where a.id=i.attachment_id)
       and not exists(select 1 from storage.objects o where o.bucket_id='anexos' and o.name=c.source_path)
       and exists(select 1 from storage.objects o where o.bucket_id='medsync-tiss-archive' and o.name=b.archive_path);
     if actual<>n then failure:='move_integrity_mismatch';
     else update private.medsync_tiss_archive_maintenance set state='complete',updated_at=now() where run_id=p_run and ordinal=q.ordinal; end if;
    end if;
   end if;
  end if;
  if failure is not null then
   update private.medsync_tiss_archive_maintenance set state='blocked',failure_code=failure,updated_at=now() where run_id=p_run and ordinal=q.ordinal;
   if exists(select 1 from cron.job where jobname=job_name) then perform cron.unschedule(job_name); end if;
   return jsonb_build_object('state','blocked','ordinal',q.ordinal,'reason',failure);
  end if;
 end if;
 -- No new work after three hours; the run never reschedules itself.
 if (select min(created_at) from private.medsync_tiss_archive_maintenance where run_id=p_run)<now()-interval '3 hours' then
  update private.medsync_tiss_archive_maintenance set state='blocked',failure_code='deadline',updated_at=now() where run_id=p_run and state='queued';
  if exists(select 1 from cron.job where jobname=job_name) then perform cron.unschedule(job_name); end if;
  return jsonb_build_object('state','deadline');
 end if;
 select * into q from private.medsync_tiss_archive_maintenance where run_id=p_run and state='queued' order by ordinal limit 1 for update;
 if not found then
  if exists(select 1 from cron.job where jobname=job_name) then perform cron.unschedule(job_name); end if;
  return jsonb_build_object('state','complete');
 end if;
 if not exists(select 1 from cron.job where active and position(q.project_url||'/' in command)>0)
    or exists(select 1 from public.medsync_tiss_archive_items where arquivo_estado='movendo' or message_id=any(q.message_ids)) then
  update private.medsync_tiss_archive_maintenance set state='blocked',failure_code='pending_or_indexed',updated_at=now() where run_id=p_run and ordinal=q.ordinal;
  if exists(select 1 from cron.job where jobname=job_name) then perform cron.unschedule(job_name); end if;
  return jsonb_build_object('state','blocked','reason','pending_or_indexed');
 end if;
 req:=net.http_post(url:=q.project_url||'/functions/v1/tiss-archive-pilot',
   headers:=jsonb_build_object('Content-Type','application/json','x-medsync-sync-key',(select secret from private.tiss_sync_secret limit 1)),
   body:=jsonb_build_object('mode','copy_empty_batch','message_ids',to_jsonb(q.message_ids)),timeout_milliseconds:=120000);
 update private.medsync_tiss_archive_maintenance set state='copying',request_id=req,updated_at=now() where run_id=p_run and ordinal=q.ordinal;
 return jsonb_build_object('state','copying','ordinal',q.ordinal,'count',cardinality(q.message_ids));
exception when others then
 -- Any unexpected failure rolls back this tick; keep the verified archives and
 -- stop instead of blindly retrying. Never log payloads, secrets or SQL errors.
 update private.medsync_tiss_archive_maintenance set state='blocked',failure_code='tick_failed',updated_at=now() where run_id=p_run and state in ('queued','copying','moving');
 if exists(select 1 from cron.job where jobname=job_name) then perform cron.unschedule(job_name); end if;
 return jsonb_build_object('state','blocked','reason','tick_failed');
end;
$function$;
revoke all on function private.medsync_tiss_archive_maintenance_tick(uuid) from public,anon,authenticated,service_role;

create or replace function private.medsync_tiss_archive_maintenance_start(p_project_url text,p_limit integer default 400)
returns jsonb language plpgsql security invoker set search_path='' set statement_timeout='45s' set lock_timeout='2s'
as $function$
declare run uuid:=gen_random_uuid(); n integer; batches integer; job bigint;
begin
 if p_project_url is null or p_project_url !~ '^https://[a-z0-9]{20}\.supabase\.co$'
    or not exists(select 1 from cron.job where active and position(p_project_url||'/' in command)>0)
 then raise exception 'unverified_maintenance_project'; end if;
 if p_limit is null or p_limit not between 1 and 400 then raise exception 'invalid_maintenance_limit'; end if;
 if not pg_try_advisory_xact_lock(hashtextextended('medsync-tiss-archive-start',0))
 then return jsonb_build_object('state','busy'); end if;
 if exists(select 1 from cron.job where jobname like 'medsync-tiss-archive-%')
    or exists(select 1 from public.medsync_tiss_archive_items where arquivo_estado='movendo')
 then return jsonb_build_object('state','busy_or_pending'); end if;
 -- Bound to a single tenant, old empty automated returns with small source XMLs.
 -- The copy handler rechecks structure/hash; the move handler rechecks references.
 with candidates as materialized (
  select m.id,m.tenant_id,m.recebido_em
  from public.tiss_mensagens_recebidas m
  join public.anexos a on a.id=case when (m.metadata->>'anexo_id') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then (m.metadata->>'anexo_id')::uuid end
   and a.tenant_id=m.tenant_id and a.storage_path=m.storage_path
  where m.tipo_mensagem='DEMONSTRATIVO_PAGAMENTO' and m.status_processamento='ignorado' and m.origem='webservice'
   and m.recebido_em<now()-interval '30 days' and m.numero_protocolo is null and m.numero_demonstrativo is null
   and m.conciliacao_id is null and m.erro_processamento is null and m.metadata->>'classificacao_retorno'='sem_dados'
   and m.metadata->>'coleta_automatica'='true' and m.metadata->>'requer_acao_humana'='false'
   and not(m.metadata ?| array['aplicacao','clinica_lote_id']) and coalesce(m.metadata->>'contexto','')<>'clinica'
   and m.metadata->'auto_conciliacao'->'conciliacoes'='[]'::jsonb
   and m.metadata->'auto_conciliacao'->'criadas'='0'::jsonb and m.metadata->'auto_conciliacao'->'existentes'='0'::jsonb
   and jsonb_typeof(m.metadata->'auto_conciliacao'->'revisao')='array'
   and not exists(select 1 from jsonb_array_elements(case when jsonb_typeof(m.metadata->'auto_conciliacao'->'revisao')='array' then m.metadata->'auto_conciliacao'->'revisao' else '[]'::jsonb end) r
    where jsonb_typeof(r)<>'object' or r->'lote' is distinct from 'null'::jsonb or r->'protocolo' is distinct from 'null'::jsonb
    or exists(select 1 from jsonb_object_keys(case when jsonb_typeof(r)='object' then r else '{}'::jsonb end) k where k not in ('lote','protocolo','motivo')))
   and a.categoria='xml_tiss_webservice' and a.conciliacao_id is null and a.guia_tiss_id is null and a.glosa_id is null and a.recurso_id is null
   and a.tamanho between 1 and 2000 and a.url='medsync-private://anexos/'||m.storage_path
   and m.storage_path ~ ('^'||m.tenant_id::text||'/tiss-auto/[0-9]{4}-[0-9]{2}-[0-9]{2}/'||m.hash_sha256||'\.xml$')
   and not exists(select 1 from public.medsync_tiss_archive_items i where i.message_id=m.id)
  order by m.recebido_em,m.id limit p_limit
 ), numbered as (
  select id,row_number() over(order by recebido_em,id) rn from candidates where tenant_id=(select tenant_id from candidates order by recebido_em,id limit 1)
 )
 insert into private.medsync_tiss_archive_maintenance(run_id,ordinal,project_url,message_ids)
 select run,((rn-1)/40+1)::int,p_project_url,array_agg(id order by rn) from numbered group by ((rn-1)/40+1)::int;
 select coalesce(sum(cardinality(message_ids)),0),count(*) into n,batches from private.medsync_tiss_archive_maintenance where run_id=run;
 if n=0 then return jsonb_build_object('state','no_candidates'); end if;
 job:=cron.schedule('medsync-tiss-archive-'||run::text,'*/3 * * * *',format('select private.medsync_tiss_archive_maintenance_tick(%L::uuid)',run::text));
 return jsonb_build_object('state','scheduled','run_id',run,'candidate_count',n,'batches',batches,'job_id',job);
end;
$function$;
revoke all on function private.medsync_tiss_archive_maintenance_start(text,integer) from public,anon,authenticated,service_role;
