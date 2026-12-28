-- One bounded manifest per compressed group, no per-XML copy of the live queue.
-- The migration installs no schedule and selects no messages.
create table public.medsync_tiss_xml_packs (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null,
  tenant_id uuid not null,
  message_ids uuid[] not null check (cardinality(message_ids) between 1 and 160),
  state text not null default 'queued' check (state in ('queued','copying','verified','consolidating','packed','blocked')),
  approved boolean not null default false,
  archive_sha256 text check (archive_sha256 ~ '^[a-f0-9]{64}$'),
  raw_bytes integer check (raw_bytes between 1 and 8388608),
  gzip_bytes integer check (gzip_bytes between 1 and 9437184),
  verified_at timestamptz,
  packed_at timestamptz,
  lease uuid,
  request_id bigint,
  attempts int not null default 0,
  failure text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (verified_at is null or (archive_sha256 is not null and gzip_bytes is not null and raw_bytes is not null)),
  check (state not in ('verified','consolidating','packed') or verified_at is not null)
);
create index medsync_tiss_xml_packs_ids on public.medsync_tiss_xml_packs using gin (message_ids);
create index medsync_tiss_xml_packs_run on public.medsync_tiss_xml_packs(run_id,state);
alter table public.medsync_tiss_xml_packs enable row level security;
revoke all on public.medsync_tiss_xml_packs from public,anon,authenticated,service_role;
grant select on public.medsync_tiss_xml_packs to service_role;

-- Only a live internal job can obtain the snapshot. No XML, credentials or business fields.
create function public.medsync_tiss_xml_sources(p_id uuid,p_lease uuid)
returns table(id uuid,tenant_id uuid,storage_path text,hash_sha256 text,object_id uuid,
  object_version text,bytes bigint,mime text,can_replace boolean)
language sql stable security definer set search_path='' set statement_timeout='12s' as $$
 select m.id,m.tenant_id,m.storage_path::text,m.hash_sha256::text,o.id,o.version::text,
        (o.metadata->>'size')::bigint,(o.metadata->>'mimetype')::text,
        (o.id is not null and o.archived_at is null and not coalesce(o.is_versioned,false)
        and o.owner_id is null and coalesce(o.user_metadata,'{}')='{}'::jsonb
        and m.status_processamento<>'processando' and i.message_id is null) as can_replace
 from public.medsync_tiss_xml_packs p
 cross join lateral unnest(p.message_ids) with ordinality target(mid,seq)
 join public.tiss_mensagens_recebidas m on m.id=target.mid and m.tenant_id=p.tenant_id
 left join public.medsync_tiss_archive_items i on i.message_id=m.id
 left join storage.objects o on o.bucket_id='anexos' and o.name=m.storage_path
 where p.id=p_id and p.lease=p_lease and p.state in ('copying','consolidating')
   and p.updated_at>now()-interval '135 seconds'
 order by target.seq
$$;
revoke all on function public.medsync_tiss_xml_sources(uuid,uuid) from public,anon,authenticated;
grant execute on function public.medsync_tiss_xml_sources(uuid,uuid) to service_role;

create function public.medsync_tiss_xml_summary(p_tenant uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
   'planned',coalesce(sum(cardinality(message_ids)),0),
   'verified',coalesce(sum(cardinality(message_ids)) filter(where verified_at is not null),0),
   'packed',coalesce(sum(cardinality(message_ids)) filter(where state='packed'),0),
   'blocked',coalesce(sum(cardinality(message_ids)) filter(where state='blocked'),0),
   'source_bytes',coalesce(sum(raw_bytes) filter(where verified_at is not null),0),
   'gzip_bytes',coalesce(sum(gzip_bytes) filter(where verified_at is not null),0),
   'backup_bytes',coalesce(sum(gzip_bytes) filter(where state='packed'),0))
 from public.medsync_tiss_xml_packs where tenant_id=p_tenant
$$;
revoke all on function public.medsync_tiss_xml_summary(uuid) from public,anon,authenticated;
grant execute on function public.medsync_tiss_xml_summary(uuid) to service_role;

-- Finite inventory: one tenant, current messages only, no triggering of any TISS action.
-- Existing v1 copies use their own index and recovery protocol.
create function private.medsync_xml_plan(p_tenant uuid,p_limit int default 200000)
returns uuid language plpgsql security invoker set search_path='' as $$
declare r uuid:=gen_random_uuid();
begin
 if p_limit not between 1 and 200000 or p_limit is null or p_tenant is null then raise exception 'invalid_plan'; end if;
 lock table public.medsync_tiss_xml_packs in share row exclusive mode;
 with existing as (select unnest(message_ids) mid from public.medsync_tiss_xml_packs where tenant_id=p_tenant),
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
$$;
revoke all on function private.medsync_xml_plan(uuid,int) from public,anon,authenticated,service_role;

-- Only postgres dispatches manifests, using the same project's internal sync credential.
-- A separately approved run is required to replace individual objects with BOTH verified copies.
create function private.medsync_xml_tick(p_run uuid,p_url text,p_parallel int default 2)
returns text language plpgsql security invoker set search_path='' set lock_timeout='2s' as $$
declare p public.medsync_tiss_xml_packs; r record; data jsonb; ok boolean; reason text;
  job text:='xml-pack-'||p_run::text; marker uuid; req bigint; busy int; stage text; prefix text;
begin
 if not pg_try_advisory_xact_lock(hashtextextended(job,0)) then return 'busy'; end if;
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
           select from storage.objects o where o.bucket_id='anexos' and o.name=m.storage_path));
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
   if exists(select from cron.job where jobname=job) then perform cron.unschedule(job); end if;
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
   if exists(select from cron.job where jobname=job) then perform cron.unschedule(job); end if;
   return 'finished';
 end if;
 return 'working';
end
$$;
revoke all on function private.medsync_xml_tick(uuid,text,int) from public,anon,authenticated,service_role;
