-- Exponential-style retry backoff for technical notification failures.
-- Keep every event, dispatch token, claim, timestamps and financial associations.
create or replace function private.tiss_email_retry_delay(p_attempts integer)
returns interval
language sql
immutable
set search_path = pg_catalog
as $$
  select case
    when coalesce(p_attempts, 0) >= 10 then interval '24 hours'
    when coalesce(p_attempts, 0) >= 5 then interval '4 hours'
    when coalesce(p_attempts, 0) >= 3 then interval '1 hour'
    when coalesce(p_attempts, 0) >= 2 then interval '30 minutes'
    else interval '10 minutes'
  end
$$;
revoke all on function private.tiss_email_retry_delay(integer) from public, anon, authenticated;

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
      and (status = 'pendente' or updated_at + private.tiss_email_retry_delay(tentativas) <= now())
    order by (status <> 'pendente'), proxima_tentativa_em, created_at
    limit 20
  loop
    begin
      perform net.http_post(
        url := 'https://ocgewfyozlfrelrfpcer.supabase.co/functions/v1/tiss-email-notifier',
        headers := jsonb_build_object('Content-Type', 'application/json'),
        body := jsonb_build_object('evento_id', v_row.id, 'dispatch_token', v_row.dispatch_token),
        timeout_milliseconds := 8000
      );
      -- A request accepted by pg_net can still fail before the Edge Function
      -- claims it. Space those network failures too, without claiming the event.
      update public.tiss_email_notificacoes
        set proxima_tentativa_em = greatest(proxima_tentativa_em, now() + interval '5 minutes')
      where id = v_row.id;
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

-- Existing failed notifications: defer without discarding any queue record.
update public.tiss_email_notificacoes
  set proxima_tentativa_em = greatest(proxima_tentativa_em, updated_at + private.tiss_email_retry_delay(tentativas))
where status in ('erro','parcial','aguardando_configuracao');

do $$
begin
  if private.tiss_email_retry_delay(1) <> interval '10 minutes'
     or private.tiss_email_retry_delay(2) <> interval '30 minutes'
     or private.tiss_email_retry_delay(3) <> interval '1 hour'
     or private.tiss_email_retry_delay(5) <> interval '4 hours'
     or private.tiss_email_retry_delay(10) <> interval '24 hours' then
    raise exception 'TISS retry delay regression';
  end if;
end $$;
