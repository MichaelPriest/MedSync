-- Project-wide infrastructure metrics: only platform administrators, never tenant admins.
-- Capture one bounded aggregate per day, with no patient, XML, secret or provider payload.
create table if not exists private.medsync_maintenance_daily_metrics (
 day date primary key,
 captured_at timestamptz not null,
 database_bytes bigint not null,
 archived_count bigint not null,
 copied_count bigint not null,
 pending_count bigint not null,
 compressed_bytes bigint not null,
 uncompressed_bytes bigint not null,
 automation_state text not null default 'monitoring'
);
alter table private.medsync_maintenance_daily_metrics enable row level security;
revoke all on private.medsync_maintenance_daily_metrics from public,anon,authenticated,service_role;

create table if not exists private.medsync_maintenance_settings (
 singleton boolean primary key default true check(singleton),
 automatic_archive boolean not null default false,
 updated_at timestamptz not null default now(),
 updated_by uuid
);
alter table private.medsync_maintenance_settings enable row level security;
revoke all on private.medsync_maintenance_settings from public,anon,authenticated,service_role;
insert into private.medsync_maintenance_settings(singleton) values(true) on conflict do nothing;

-- At most one explicit retry of a timed-out batch; this is not a generic restart.
create table if not exists private.medsync_maintenance_retries (
 run_id uuid not null,
 ordinal integer not null,
 requested_at timestamptz not null default now(),
 requested_by uuid,
 primary key(run_id,ordinal)
);
alter table private.medsync_maintenance_retries enable row level security;
revoke all on private.medsync_maintenance_retries from public,anon,authenticated,service_role;

create or replace function private.medsync_maintenance_retry_allowed(p_run uuid,p_ordinal integer)
returns boolean language sql stable security invoker set search_path='' as $$
 select exists(
  select 1 from private.medsync_tiss_archive_maintenance q
  join public.medsync_tiss_archive_batches b on b.id=q.batch_id
  join net._http_response h on h.id=q.request_id
  where q.run_id=p_run and q.ordinal=p_ordinal and q.state='blocked'
    and q.failure_code='move_not_complete' and h.status_code=200 and not coalesce(h.timed_out,false)
    and h.content::jsonb->>'state'='db_timeout'
    and q.created_at>now()-interval '2 hours 45 minutes'
    and q.updated_at<now()-interval '1 minute'
    and not exists(select 1 from private.medsync_maintenance_retries r where r.run_id=q.run_id and r.ordinal=q.ordinal)
    and not exists(select 1 from private.medsync_tiss_archive_maintenance x where x.created_at>q.created_at and x.run_id<>q.run_id)
    and not exists(select 1 from private.medsync_tiss_archive_maintenance x where x.run_id=q.run_id and x.ordinal<>q.ordinal and x.state in ('blocked','copying','moving'))
    and not exists(select 1 from cron.job where jobname like 'medsync-tiss-archive-%')
    and not exists(select 1 from public.medsync_tiss_archive_items where arquivo_estado='movendo')
    and exists(select 1 from cron.job where active and position(q.project_url||'/' in command)>0)
    and b.kind='demonstrativo_sem_dados' and b.verified_at is not null and b.item_count=cardinality(q.message_ids)
    and b.message_ids @> q.message_ids and b.message_ids <@ q.message_ids
    and exists(select 1 from storage.objects o where o.bucket_id='medsync-tiss-archive' and o.name=b.archive_path
      and o.archived_at is null and not o.is_delete_marker and o.metadata->>'size'=b.compressed_bytes::text)
    and (select count(*) from public.medsync_tiss_archive_items i
      join public.tiss_mensagens_recebidas m on m.id=i.message_id and m.hash_sha256=i.hash_sha256
      join public.anexos a on a.id=i.attachment_id and a.tenant_id=i.tenant_id and a.storage_path=m.storage_path
      where i.batch_id=q.batch_id and i.message_id=any(q.message_ids) and i.arquivo_estado='copiado'
        and not exists(select 1 from public.medsync_tiss_archive_move_claims c where c.message_id=i.message_id))=cardinality(q.message_ids)
 );
$$;
revoke all on function private.medsync_maintenance_retry_allowed(uuid,integer) from public,anon,authenticated,service_role;

create or replace function private.medsync_maintenance_retry_internal(p_run uuid,p_ordinal integer,p_actor uuid default null)
returns jsonb language plpgsql security invoker set search_path='' set lock_timeout='2s' set statement_timeout='20s' as $$
declare q private.medsync_tiss_archive_maintenance; req bigint; job bigint; job_name text:='medsync-tiss-archive-'||p_run::text;
begin
 if not pg_try_advisory_xact_lock(hashtextextended('medsync-tiss-archive-start',0)) or not pg_try_advisory_xact_lock(hashtextextended(job_name,0))
 then return jsonb_build_object('state','busy'); end if;
 select * into q from private.medsync_tiss_archive_maintenance where run_id=p_run and ordinal=p_ordinal for update;
 if not found or not private.medsync_maintenance_retry_allowed(p_run,p_ordinal) then return jsonb_build_object('state','not_eligible'); end if;
 -- Schedule only the same previously verified manifest. The existing Edge handler
 -- rechecks every source hash, live references and transactional claim before moving.
 insert into private.medsync_maintenance_retries(run_id,ordinal,requested_by) values(p_run,p_ordinal,p_actor);
 req:=net.http_post(url:=q.project_url||'/functions/v1/tiss-archive-pilot',
   headers:=jsonb_build_object('Content-Type','application/json','x-medsync-sync-key',(select secret from private.tiss_sync_secret limit 1)),
   body:=jsonb_build_object('mode','move_empty_batch','batch_id',q.batch_id,'message_ids',to_jsonb(q.message_ids)),timeout_milliseconds:=145000);
 update private.medsync_tiss_archive_maintenance set state='moving',request_id=req,failure_code=null,updated_at=now() where run_id=p_run and ordinal=p_ordinal;
 job:=cron.schedule(job_name,'*/3 * * * *',format('select private.medsync_tiss_archive_maintenance_tick(%L::uuid)',p_run::text));
 return jsonb_build_object('state','scheduled','count',cardinality(q.message_ids));
end;
$$;
revoke all on function private.medsync_maintenance_retry_internal(uuid,integer,uuid) from public,anon,authenticated,service_role;

create or replace function private.medsync_maintenance_capture()
returns void language plpgsql security invoker set search_path='' set statement_timeout='20s' as $$
begin
 insert into private.medsync_maintenance_daily_metrics(day,captured_at,database_bytes,archived_count,copied_count,pending_count,compressed_bytes,uncompressed_bytes)
 select (now() at time zone 'America/Sao_Paulo')::date,now(),pg_database_size(current_database()),
   count(*) filter(where arquivo_estado='arquivado'),count(*) filter(where arquivo_estado='copiado'),
   count(*) filter(where arquivo_estado='movendo'),
   (select coalesce(sum(compressed_bytes),0) from public.medsync_tiss_archive_batches where verified_at is not null),
   (select coalesce(sum(uncompressed_bytes),0) from public.medsync_tiss_archive_batches where verified_at is not null)
 from public.medsync_tiss_archive_items
 on conflict(day) do update set captured_at=excluded.captured_at,database_bytes=excluded.database_bytes,
  archived_count=excluded.archived_count,copied_count=excluded.copied_count,pending_count=excluded.pending_count,
  compressed_bytes=excluded.compressed_bytes,uncompressed_bytes=excluded.uncompressed_bytes;
 -- Only these disposable daily aggregate measurements; retain 90 days.
 delete from private.medsync_maintenance_daily_metrics where day<(now() at time zone 'America/Sao_Paulo')::date-89;
end;
$$;
revoke all on function private.medsync_maintenance_capture() from public,anon,authenticated,service_role;

create or replace function private.medsync_maintenance_daily()
returns void language plpgsql security invoker set search_path='' set statement_timeout='60s' set lock_timeout='2s' as $$
declare project text; result jsonb; status text:='monitoring_only';
begin
 if not pg_try_advisory_xact_lock(hashtextextended('medsync-maintenance-daily',0)) then return; end if;
 perform private.medsync_maintenance_capture();
 if (select automatic_archive from private.medsync_maintenance_settings where singleton) then
  if pg_database_size(current_database())<400000000 then status:='below_threshold';
  elsif exists(select 1 from private.medsync_tiss_archive_maintenance where state<>'complete')
     or exists(select 1 from public.medsync_tiss_archive_items where arquivo_estado='movendo')
     or exists(select 1 from cron.job where jobname like 'medsync-tiss-archive-%')
  then status:='blocked_or_active';
  else
   select project_url into project from private.medsync_tiss_archive_maintenance order by created_at desc limit 1;
   if project is null then status:='project_unverified';
   else
    begin
     result:=private.medsync_tiss_archive_maintenance_start(project,400);
     status:=case result->>'state' when 'scheduled' then 'scheduled' when 'no_candidates' then 'no_candidates' else 'blocked_or_active' end;
    exception when others then status:='start_failed';
    end;
   end if;
  end if;
 end if;
 update private.medsync_maintenance_daily_metrics set automation_state=status where day=(now() at time zone 'America/Sao_Paulo')::date;
end;
$$;
revoke all on function private.medsync_maintenance_daily() from public,anon,authenticated,service_role;

-- Non-exposed privileged implementation; the exposed API is an invoker wrapper.
create or replace function private.medsync_maintenance_overview()
returns jsonb language plpgsql stable security definer set search_path='' set statement_timeout='15s' as $$
declare result jsonb; recent_run uuid;
begin
 if not private.is_platform_admin() then raise exception 'Acesso restrito a administradores da plataforma.' using errcode='42501'; end if;
 select run_id into recent_run from private.medsync_tiss_archive_maintenance order by created_at desc limit 1;
 select jsonb_build_object(
  'measured_at',now(),'database_bytes',pg_database_size(current_database()),'limit_bytes',500000000,
  'target_bytes',400000000,'automatic_archive',(select automatic_archive from private.medsync_maintenance_settings where singleton),
  'monitoring_active',exists(select 1 from cron.job where jobname='medsync-platform-maintenance-daily' and active),
  'maintenance_active',exists(select 1 from cron.job where jobname like 'medsync-tiss-archive-%' and active),
  'archive', (select jsonb_build_object('archived',count(*) filter(where arquivo_estado='arquivado'),
   'copied',count(*) filter(where arquivo_estado='copiado'),'pending',count(*) filter(where arquivo_estado='movendo'),
   'restored',count(*) filter(where arquivo_estado='restaurado'),
   'compressed_bytes',(select coalesce(sum(compressed_bytes),0) from public.medsync_tiss_archive_batches where verified_at is not null),
   'uncompressed_bytes',(select coalesce(sum(uncompressed_bytes),0) from public.medsync_tiss_archive_batches where verified_at is not null))
   from public.medsync_tiss_archive_items),
  'tables',(select coalesce(jsonb_agg(to_jsonb(t) order by t.bytes desc),'[]'::jsonb) from (
    select schemaname as schema,relname as name,pg_total_relation_size(relid) as bytes
    from pg_stat_user_tables order by pg_total_relation_size(relid) desc limit 10)t),
  'history',(select coalesce(jsonb_agg(to_jsonb(h) order by h.day),'[]'::jsonb) from
    (select day,captured_at,database_bytes,archived_count,compressed_bytes,automation_state from private.medsync_maintenance_daily_metrics order by day desc limit 30)h),
  'run_id',recent_run,
  'batches',(select coalesce(jsonb_agg(jsonb_build_object('ordinal',q.ordinal,'state',q.state,'count',cardinality(q.message_ids),
    'updated_at',q.updated_at,'failure_code',q.failure_code,'retry_allowed',case when q.state='blocked' then private.medsync_maintenance_retry_allowed(q.run_id,q.ordinal) else false end) order by q.ordinal),'[]'::jsonb)
    from private.medsync_tiss_archive_maintenance q where q.run_id=recent_run),
  'blocked_runs',(select count(distinct run_id) from private.medsync_tiss_archive_maintenance where state='blocked')
 ) into result;
 return result;
end;
$$;
revoke all on function private.medsync_maintenance_overview() from public,anon,authenticated,service_role;
grant execute on function private.medsync_maintenance_overview() to authenticated;

create or replace function private.medsync_maintenance_admin_retry(p_run uuid,p_ordinal integer)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if not private.is_platform_admin() then raise exception 'Acesso restrito a administradores da plataforma.' using errcode='42501'; end if;
 return private.medsync_maintenance_retry_internal(p_run,p_ordinal,auth.uid());
end;
$$;
revoke all on function private.medsync_maintenance_admin_retry(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function private.medsync_maintenance_admin_retry(uuid,integer) to authenticated;

create or replace function private.medsync_maintenance_admin_settings(p_enabled boolean)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if not private.is_platform_admin() then raise exception 'Acesso restrito a administradores da plataforma.' using errcode='42501'; end if;
 if p_enabled is null then raise exception 'invalid_setting'; end if;
 update private.medsync_maintenance_settings set automatic_archive=p_enabled,updated_at=now(),updated_by=auth.uid() where singleton;
 return p_enabled;
end;
$$;
revoke all on function private.medsync_maintenance_admin_settings(boolean) from public,anon,authenticated,service_role;
grant execute on function private.medsync_maintenance_admin_settings(boolean) to authenticated;

create or replace function public.platform_maintenance_overview() returns jsonb language sql security invoker set search_path='' as
$$ select private.medsync_maintenance_overview() $$;
create or replace function public.platform_maintenance_retry(p_run uuid,p_ordinal integer) returns jsonb language sql security invoker set search_path='' as
$$ select private.medsync_maintenance_admin_retry(p_run,p_ordinal) $$;
create or replace function public.platform_maintenance_settings(p_enabled boolean) returns boolean language sql security invoker set search_path='' as
$$ select private.medsync_maintenance_admin_settings(p_enabled) $$;
revoke all on function public.platform_maintenance_overview(),public.platform_maintenance_retry(uuid,integer),public.platform_maintenance_settings(boolean) from public,anon,authenticated,service_role;
grant execute on function public.platform_maintenance_overview(),public.platform_maintenance_retry(uuid,integer),public.platform_maintenance_settings(boolean) to authenticated;

-- Monitoring is automatic; new archiving windows are opt-in and fail closed if a prior run is incomplete.
select private.medsync_maintenance_capture();
select cron.schedule('medsync-platform-maintenance-daily','30 6 * * *','select private.medsync_maintenance_daily()');
