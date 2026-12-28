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
 -- Preserve interactive capacity. Finish accounting for any previous responses
 -- above, then skip dispatch during or immediately after Storage maintenance.
 if exists(select 1 from public.medsync_tiss_xml_packs where run_id=p_run
    and (state='queued' or (state='verified' and approved))) and (
    exists(select 1 from pg_catalog.pg_stat_progress_vacuum
      where relid='storage.objects'::regclass)
    or exists(select 1 from pg_catalog.pg_stat_all_tables where relid='storage.objects'::regclass
      and greatest(last_autovacuum,last_vacuum)>clock_timestamp()-interval '30 seconds')
    or exists(select 1 from pg_catalog.pg_stat_activity a
      where a.datname=current_database() and a.pid<>pg_backend_pid() and a.state='active' and
       ((a.backend_type='autovacuum worker' and a.query ilike '%storage.objects%') or
        (a.backend_type='client backend' and (a.wait_event_type='Lock'
         or a.query_start<clock_timestamp()-interval '6 seconds'))))
    or (select count(*) from pg_catalog.pg_stat_activity a where a.datname=current_database()
        and a.backend_type='client backend' and a.state='active' and a.pid<>pg_backend_pid())>=5
 ) then return 'yield_to_app'; end if;
 -- The project also serves billing, so a maximum of two workers may run per plan.
 p_parallel:=least(p_parallel,2);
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
revoke all on function private.medsync_xml_tick(uuid,text,int) from public,anon,authenticated,service_role;
