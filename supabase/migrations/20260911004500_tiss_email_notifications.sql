-- Notificações por e-mail após atualização automática via WebService TISS.
-- O processamento financeiro nunca depende do envio do e-mail: falhas ficam em fila para retry.

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema extensions;
create schema if not exists private;

create table if not exists public.tiss_email_notificacoes (
  id uuid primary key default gen_random_uuid(),
  dispatch_token text not null default encode(gen_random_bytes(24), 'hex'),
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  tiss_mensagem_id uuid not null references public.tiss_mensagens_recebidas(id) on delete cascade,
  conciliacao_ids uuid[] not null default '{}'::uuid[],
  tipo_mensagem text,
  numero_demonstrativo text,
  status text not null default 'pendente',
  tentativas integer not null default 0,
  proxima_tentativa_em timestamptz not null default now(),
  destinatarios_total integer not null default 0,
  destinatarios_enviados integer not null default 0,
  provider text,
  provider_message_ids jsonb not null default '{}'::jsonb,
  ultimo_erro text,
  enviado_em timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tiss_email_notificacoes_status_check check (
    status = any (array['pendente','enviando','parcial','erro','aguardando_configuracao','enviado','sem_destinatarios']::text[])
  ),
  constraint tiss_email_notificacoes_dispatch_token_key unique (dispatch_token),
  constraint tiss_email_notificacoes_mensagem_key unique (tiss_mensagem_id)
);

create index if not exists idx_tiss_email_notificacoes_retry
  on public.tiss_email_notificacoes (status, proxima_tentativa_em)
  where status in ('pendente','parcial','erro','aguardando_configuracao','enviando');
create index if not exists idx_tiss_email_notificacoes_tenant
  on public.tiss_email_notificacoes (tenant_id, created_at desc);

alter table public.tiss_email_notificacoes enable row level security;
revoke all on public.tiss_email_notificacoes from anon, authenticated;
grant all on public.tiss_email_notificacoes to service_role;

comment on table public.tiss_email_notificacoes is
  'Fila interna de notificações por e-mail geradas após retornos TISS automáticos processados.';
comment on column public.tiss_email_notificacoes.dispatch_token is
  'Token de capacidade por evento usado somente para despachar a Edge Function sem expor uma credencial global.';

create or replace function private.enqueue_tiss_email_notificacao()
returns trigger
language plpgsql
security definer
set search_path = public, private, extensions, pg_temp
as $$
declare
  v_ids uuid[] := '{}'::uuid[];
  v_evento_id uuid;
  v_dispatch_token text;
  v_item text;
  v_application_ids jsonb;
begin
  if new.status_processamento <> 'processado'
     or old.status_processamento is not distinct from 'processado'
     or lower(coalesce(new.metadata->>'coleta_automatica', 'false')) <> 'true' then
    return new;
  end if;

  v_application_ids := new.metadata #> '{aplicacao,conciliacoes}';
  if jsonb_typeof(v_application_ids) <> 'array' then
    v_application_ids := '[]'::jsonb;
  end if;

  for v_item in select value from jsonb_array_elements_text(v_application_ids)
  loop
    if v_item ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' then
      v_ids := array_append(v_ids, v_item::uuid);
    end if;
  end loop;

  if cardinality(v_ids) = 0 and new.conciliacao_id is not null then
    v_ids := array[new.conciliacao_id];
  end if;

  select coalesce(array_agg(distinct x), '{}'::uuid[]) into v_ids
  from unnest(v_ids) as x;

  if cardinality(v_ids) = 0 then
    return new;
  end if;

  insert into public.tiss_email_notificacoes (
    tenant_id, tiss_mensagem_id, conciliacao_ids, tipo_mensagem, numero_demonstrativo,
    status, proxima_tentativa_em, updated_at
  ) values (
    new.tenant_id, new.id, v_ids, new.tipo_mensagem, new.numero_demonstrativo,
    'pendente', now(), now()
  )
  on conflict (tiss_mensagem_id) do update
  set conciliacao_ids = excluded.conciliacao_ids,
      tipo_mensagem = excluded.tipo_mensagem,
      numero_demonstrativo = excluded.numero_demonstrativo,
      updated_at = now()
  where public.tiss_email_notificacoes.status <> 'enviado'
  returning id, dispatch_token into v_evento_id, v_dispatch_token;

  if v_evento_id is null then
    return new;
  end if;

  begin
    perform net.http_post(
      url := 'https://ocgewfyozlfrelrfpcer.supabase.co/functions/v1/tiss-email-notifier',
      headers := jsonb_build_object('Content-Type', 'application/json'),
      body := jsonb_build_object('evento_id', v_evento_id, 'dispatch_token', v_dispatch_token),
      timeout_milliseconds := 8000
    );
  exception when others then
    update public.tiss_email_notificacoes
      set status = 'erro',
          ultimo_erro = left('Falha ao despachar notificação: ' || sqlerrm, 1500),
          proxima_tentativa_em = now() + interval '5 minutes',
          updated_at = now()
    where id = v_evento_id;
  end;

  return new;
end;
$$;

revoke all on function private.enqueue_tiss_email_notificacao() from public, anon, authenticated;

drop trigger if exists trg_tiss_email_notificacao on public.tiss_mensagens_recebidas;
create trigger trg_tiss_email_notificacao
after update of status_processamento on public.tiss_mensagens_recebidas
for each row execute function private.enqueue_tiss_email_notificacao();

create or replace function private.dispatch_tiss_email_notificacoes_pendentes()
returns integer
language plpgsql
security definer
set search_path = public, private, extensions, pg_temp
as $$
declare
  v_row record;
  v_count integer := 0;
begin
  -- Recupera claims abandonados por timeout/crash da Edge Function.
  update public.tiss_email_notificacoes
  set status = 'erro',
      ultimo_erro = coalesce(ultimo_erro, 'Envio anterior não concluiu; liberado automaticamente para nova tentativa.'),
      proxima_tentativa_em = now(),
      updated_at = now()
  where status = 'enviando'
    and updated_at < now() - interval '15 minutes';

  for v_row in
    select id, dispatch_token
    from public.tiss_email_notificacoes
    where status in ('pendente','parcial','erro','aguardando_configuracao')
      and proxima_tentativa_em <= now()
    order by created_at
    limit 20
  loop
    begin
      perform net.http_post(
        url := 'https://ocgewfyozlfrelrfpcer.supabase.co/functions/v1/tiss-email-notifier',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body := jsonb_build_object('evento_id', v_row.id, 'dispatch_token', v_row.dispatch_token),
        timeout_milliseconds := 8000
      );
      v_count := v_count + 1;
    exception when others then
      update public.tiss_email_notificacoes
        set status = 'erro',
            ultimo_erro = left('Falha ao redisparar notificação: ' || sqlerrm, 1500),
            proxima_tentativa_em = now() + interval '10 minutes',
            updated_at = now()
      where id = v_row.id;
    end;
  end loop;
  return v_count;
end;
$$;

revoke all on function private.dispatch_tiss_email_notificacoes_pendentes() from public, anon, authenticated;

do $$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id from cron.job where jobname = 'medsync-tiss-email-retry' limit 1;
  if v_job_id is not null then
    perform cron.unschedule(v_job_id);
  end if;
  perform cron.schedule(
    'medsync-tiss-email-retry',
    '*/5 * * * *',
    $cron$select private.dispatch_tiss_email_notificacoes_pendentes();$cron$
  );
end $$;
