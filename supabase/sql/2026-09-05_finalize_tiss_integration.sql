-- Finalização da integração TISS: OAuth2, transporte mTLS e sincronização automática.
create extension if not exists pg_net with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

alter table public.convenios_integracao
  add column if not exists api_key_header text not null default 'X-API-Key',
  add column if not exists oauth_token_url text,
  add column if not exists oauth_client_id text,
  add column if not exists oauth_client_secret text,
  add column if not exists oauth_scope text,
  add column if not exists oauth_audience text,
  add column if not exists oauth_client_auth_method text not null default 'BASIC',
  add column if not exists tipo_demonstrativo_pagamento_auto text,
  add column if not exists ultima_sincronizacao_detalhes jsonb;

alter table public.convenios_integracao
  drop constraint if exists convenios_integracao_oauth_client_auth_method_check;
alter table public.convenios_integracao
  add constraint convenios_integracao_oauth_client_auth_method_check
  check (upper(coalesce(oauth_client_auth_method, 'BASIC')) = any (array['BASIC','POST']::text[]));

create table if not exists private.tiss_sync_secret (
  singleton boolean primary key default true check (singleton),
  secret text not null,
  created_at timestamptz not null default now(),
  rotated_at timestamptz not null default now()
);

insert into private.tiss_sync_secret (singleton, secret)
values (true, encode(gen_random_bytes(32), 'hex'))
on conflict (singleton) do nothing;

revoke all on private.tiss_sync_secret from public, anon, authenticated;

create or replace function public.verify_tiss_sync_key(p_key text)
returns boolean
language sql
stable
security definer
set search_path = private, public, extensions, pg_temp
as $$
  select exists (
    select 1
    from private.tiss_sync_secret s
    where p_key is not null
      and length(p_key) >= 32
      and extensions.digest(p_key, 'sha256') = extensions.digest(s.secret, 'sha256')
  );
$$;

revoke all on function public.verify_tiss_sync_key(text) from public, anon, authenticated;
grant execute on function public.verify_tiss_sync_key(text) to service_role;

do $$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id from cron.job where jobname = 'medsync-tiss-sync' limit 1;
  if v_job_id is not null then perform cron.unschedule(v_job_id); end if;
  perform cron.schedule(
    'medsync-tiss-sync',
    '*/15 * * * *',
    $cron$
      select net.http_post(
        url := 'https://ocgewfyozlfrelrfpcer.supabase.co/functions/v1/tiss-sync-worker',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-medsync-sync-key', (select secret from private.tiss_sync_secret where singleton = true)
        ),
        body := jsonb_build_object('source', 'pg_cron', 'requested_at', now()),
        timeout_milliseconds := 120000
      );
    $cron$
  );
end $$;
