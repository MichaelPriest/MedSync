-- Coordinate v1 and v2 inventories without changing the daily schedule or the financial queue.
CREATE OR REPLACE FUNCTION private.medsync_tiss_archive_maintenance_start(p_project_url text, p_limit integer DEFAULT 400)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
 SET statement_timeout TO '45s'
 SET lock_timeout TO '2s'
AS $function$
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
 with reserved as materialized (select unnest(message_ids) mid from public.medsync_tiss_xml_packs),
 candidates as materialized (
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
   and not exists(select 1 from reserved p where p.mid=m.id)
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
CREATE OR REPLACE FUNCTION private.medsync_xml_plan(p_tenant uuid, p_limit integer DEFAULT 200000)
 RETURNS uuid
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r uuid:=gen_random_uuid();
begin
 if p_limit not between 1 and 200000 or p_limit is null or p_tenant is null then raise exception 'invalid_plan'; end if;
 -- Serialize planners only. Never prevent the live inbox or its GZIP readers.
 perform pg_advisory_xact_lock(hashtextextended('medsync-tiss-archive-start',0));
 with existing as materialized (
   select unnest(message_ids) mid from public.medsync_tiss_xml_packs where tenant_id=p_tenant
   union all
   select unnest(message_ids) mid from private.medsync_tiss_archive_maintenance where state<>'complete'
 ),
 candidates as (
   select m.id,m.tipo_mensagem,m.recebido_em from public.tiss_mensagens_recebidas m
   where m.tenant_id=p_tenant
     and not exists(select 1 from existing e where e.mid=m.id)
     and not exists(select 1 from public.medsync_tiss_archive_items i where i.message_id=m.id)
   order by m.tipo_mensagem,m.recebido_em,m.id limit p_limit
 ), numbered as (select id,row_number() over(order by tipo_mensagem,recebido_em,id) seq from candidates)
 insert into public.medsync_tiss_xml_packs(run_id,tenant_id,message_ids)
 select r,p_tenant,array_agg(id order by seq) from numbered group by (seq-1)/160;
 if not found then return null; end if;
 return r;
end
$function$;
-- During the first migration the legacy nightly job finished some empty payments
-- after their GZIP copies were verified. Only already archived, fully accounted
-- items may be counted as absent. They never become removal targets.
create or replace function private.medsync_xml_finished_history(p_tenant uuid,p_ids uuid[])
returns table(mid uuid,origin_path text,sha text)
language sql stable security invoker set search_path='' as $$
 select i.message_id,c.source_path::text,i.hash_sha256::text
 from public.medsync_tiss_archive_items i
 join public.medsync_tiss_archive_move_claims c on c.message_id=i.message_id and c.finished_at is not null
 join public.medsync_tiss_archive_batches b on b.id=i.batch_id and b.tenant_id=i.tenant_id and b.verified_at is not null
 where i.tenant_id=p_tenant and i.message_id=any(p_ids) and i.arquivo_estado='arquivado'
   and b.kind='demonstrativo_sem_dados' and i.tipo_mensagem='DEMONSTRATIVO_PAGAMENTO'
   and i.message_id=any(b.message_ids) and i.attachment_id=any(b.attachment_ids)
   and c.source_path like p_tenant::text||'/tiss-auto/%/'||i.hash_sha256||'.xml'
   and not exists(select from public.tiss_mensagens_recebidas m where m.id=i.message_id)
   and not exists(select from public.anexos a where a.id=i.attachment_id)
   and not exists(select from storage.objects o where o.bucket_id='anexos' and o.name=c.source_path)
   and exists(select from storage.objects o where o.bucket_id='medsync-tiss-archive' and o.name=b.archive_path
      and (o.metadata->>'size')::bigint=b.compressed_bytes)
$$;
revoke all on function private.medsync_xml_finished_history(uuid,uuid[]) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.medsync_tiss_xml_sources(p_id uuid, p_lease uuid)
 RETURNS TABLE(id uuid, tenant_id uuid, storage_path text, hash_sha256 text, object_id uuid, object_version text, bytes bigint, mime text, can_replace boolean)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
 SET statement_timeout TO '12s'
AS $function$
 with history as materialized (
   select h.* from public.medsync_tiss_xml_packs job
   cross join lateral private.medsync_xml_finished_history(job.tenant_id,job.message_ids) h
   where job.id=p_id and job.lease=p_lease and job.state='consolidating' and job.approved
 )
 select target.mid,p.tenant_id,coalesce(m.storage_path::text,h.origin_path),coalesce(m.hash_sha256::text,h.sha),o.id,o.version::text,
        (o.metadata->>'size')::bigint,(o.metadata->>'mimetype')::text,
        (o.id is not null and o.archived_at is null and not coalesce(o.is_versioned,false)
        and o.owner_id is null and coalesce(o.user_metadata,'{}')='{}'::jsonb
        and m.status_processamento<>'processando' and i.message_id is null) as can_replace
 from public.medsync_tiss_xml_packs p
 cross join lateral unnest(p.message_ids) with ordinality target(mid,seq)
 left join history h on h.mid=target.mid
 left join public.tiss_mensagens_recebidas m on m.id=target.mid and m.tenant_id=p.tenant_id
 left join public.medsync_tiss_archive_items i on i.message_id=m.id
 left join storage.objects o on o.bucket_id='anexos' and o.name=m.storage_path
 where p.id=p_id and p.lease=p_lease and p.state in ('copying','consolidating')
   and (m.id is not null or (h.mid is not null and p.state='consolidating' and p.approved and p.verified_at is not null))
   and p.updated_at>now()-interval '135 seconds'
 order by target.seq
$function$;
CREATE OR REPLACE FUNCTION private.medsync_xml_tick(p_run uuid, p_url text, p_parallel integer DEFAULT 2)
 RETURNS text
 LANGUAGE plpgsql
 SET search_path TO ''
 SET lock_timeout TO '2s'
AS $function$
declare p public.medsync_tiss_xml_packs; r record; data jsonb; ok boolean; reason text;
  v_job_name text:='xml-pack-'||p_run::text; marker uuid; req bigint; busy int; stage text; prefix text;
begin
 if not pg_try_advisory_xact_lock(hashtextextended(v_job_name,0)) then return 'busy'; end if;
 if p_parallel is null or p_parallel not between 1 and 4 or p_url !~ '^https://[a-z0-9]{20}\.supabase\.co$'
   or not exists (select 1 from cron.job where jobname='medsync-tiss-sync' and active and position(p_url||'/functions/v1/tiss-sync-worker' in command)>0)
 then raise exception 'unverified_project'; end if;
 for p in select * from public.medsync_tiss_xml_packs where run_id=p_run and state in ('copying','consolidating') for update loop
   select status_code,content,timed_out into r from net._http_response where id=p.request_id;
   if not found and p.updated_at>clock_timestamp()-interval '180 seconds' then continue; end if;
   data:='{}';
   if r.status_code=200 and not coalesce(r.timed_out,false) then
     begin data:=r.content::jsonb; exception when others then data:='{}'; end;
   end if;
   reason:=case when r.status_code is distinct from 200 then 'http_'||coalesce(r.status_code::text,'timeout')
     when data->>'error' ~ '^[a-z_]{1,50}$' then data->>'error' else 'response_mismatch' end;
   ok:=data->>'pack_id'=p.id::text and data->>'item_count'=cardinality(p.message_ids)::text
     and data->>'success'='true' and data->>'archive_sha256' ~ '^[0-9a-f]{64}$'
     and data->>'raw_bytes' ~ '^[1-9][0-9]{0,6}$' and data->>'gzip_bytes' ~ '^[1-9][0-9]{0,6}$';
   prefix:=p.tenant_id::text||'/xml-v2/'||p.id::text||'.';
   if ok then
     ok:=exists(select from storage.objects where bucket_id='medsync-tiss-archive'
       and name=prefix||'main.gz' and metadata->>'size'=data->>'gzip_bytes');
   end if;
   if p.state='copying' then
     ok:=ok and data->>'state'='verified';
   else
     ok:=ok and p.approved and data->>'state'='packed' and data->>'archive_sha256'=p.archive_sha256
       and data->>'raw_bytes'=p.raw_bytes::text and data->>'gzip_bytes'=p.gzip_bytes::text
       and exists(select from storage.objects where bucket_id='medsync-tiss-archive'
         and name=prefix||'backup.gz' and metadata->>'size'=p.gzip_bytes::text)
       and cardinality(p.message_ids)=(select count(*) from public.tiss_mensagens_recebidas m
         where m.id=any(p.message_ids) and m.tenant_id=p.tenant_id and not exists(
           select from storage.objects o where o.bucket_id='anexos' and o.name=m.storage_path))
           +(select count(*) from private.medsync_xml_finished_history(p.tenant_id,p.message_ids));
   end if;
   if ok then
     update public.medsync_tiss_xml_packs set state=data->>'state',archive_sha256=data->>'archive_sha256',
       raw_bytes=(data->>'raw_bytes')::integer,gzip_bytes=(data->>'gzip_bytes')::integer,
       verified_at=coalesce(verified_at,now()),packed_at=case when p.state='consolidating' then now() end,
       updated_at=now(),lease=null,attempts=0,failure=null where id=p.id;
   else
     update public.medsync_tiss_xml_packs set state=case when attempts<3 and (reason in ('source_download','upload_failed','http_timeout','http_429','http_502','http_503','http_504','http_546','read_failed'))
       then case when p.state='copying' then 'queued' else 'verified' end else 'blocked' end,
       failure=reason,updated_at=now(),lease=null where id=p.id;
   end if;
 end loop;
 select count(*) into busy from public.medsync_tiss_xml_packs where run_id=p_run and state in ('copying','consolidating');
 if (select count(*) from public.medsync_tiss_xml_packs where run_id=p_run and state='blocked')>=3
    or exists(select from public.medsync_tiss_xml_packs where run_id=p_run and created_at<now()-interval '12 hours')
    or (select coalesce(sum(gzip_bytes),0) from public.medsync_tiss_xml_packs where state<>'packed')>125000000 then
   if busy>0 then return 'draining'; end if;
   if exists(select from cron.job where jobname=v_job_name) then perform cron.unschedule(v_job_name); end if;
   return 'paused';
 end if;
 if busy>=p_parallel then return 'waiting'; end if;
 for p in select * from public.medsync_tiss_xml_packs where run_id=p_run
     and (state='queued' or (state='verified' and approved)) order by verified_at nulls last,id
     limit (p_parallel-busy) for update skip locked loop
   marker:=gen_random_uuid();
   stage:=case when p.state='queued' then 'copying' else 'consolidating' end;
   req:=net.http_post(url:=p_url||'/functions/v1/tiss-archive-pilot',
     headers:=jsonb_build_object('Content-Type','application/json','x-medsync-sync-key',
       (select secret from private.tiss_sync_secret where singleton)),
     body:=jsonb_build_object('mode','xml_pack','pack_id',p.id,'lease',marker),
     timeout_milliseconds:=145000);
   update public.medsync_tiss_xml_packs set state=stage,lease=marker,request_id=req,attempts=attempts+1,
     updated_at=now() where id=p.id;
   busy:=busy+1;
 end loop;
 if busy=0 then
   if exists(select from cron.job where jobname=v_job_name) then perform cron.unschedule(v_job_name); end if;
   return 'finished';
 end if;
 return 'working';
end
$function$;
revoke all on function private.medsync_tiss_archive_maintenance_start(text,int),private.medsync_xml_plan(uuid,int),private.medsync_xml_tick(uuid,text,int) from public,anon,authenticated,service_role;
revoke all on function public.medsync_tiss_xml_sources(uuid,uuid) from public,anon,authenticated;
grant execute on function public.medsync_tiss_xml_sources(uuid,uuid) to service_role;
