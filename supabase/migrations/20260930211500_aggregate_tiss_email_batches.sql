-- Agrupa retornos TISS automaticos de uma mesma rodada em um unico e-mail.
-- O evento permanece auditavel pela mensagem ancora e pela lista completa de mensagens agregadas.

alter table public.tiss_email_notificacoes
  add column if not exists tiss_mensagem_ids uuid[] not null default '{}'::uuid[];

update public.tiss_email_notificacoes
set tiss_mensagem_ids = array[tiss_mensagem_id]
where cardinality(tiss_mensagem_ids) = 0;

comment on column public.tiss_email_notificacoes.tiss_mensagem_ids is
  'Mensagens TISS agregadas no mesmo e-mail; tiss_mensagem_id permanece como mensagem ancora do evento.';

create or replace function private.enqueue_tiss_email_notificacao()
returns trigger
language plpgsql
security definer
set search_path = public, private, extensions, pg_catalog, pg_temp
as $$
declare
  v_ids uuid[] := '{}'::uuid[];
  v_ids_notificar uuid[] := '{}'::uuid[];
  v_fingerprints jsonb := '{}'::jsonb;
  v_item text;
  v_application_ids jsonb;
  v_conciliacao_id uuid;
  v_fingerprint text;
  v_duplicado boolean;
  v_existing record;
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

  select coalesce(array_agg(distinct x), '{}'::uuid[])
  into v_ids
  from unnest(v_ids) as x;

  if cardinality(v_ids) = 0 then
    return new;
  end if;

  foreach v_conciliacao_id in array v_ids
  loop
    perform pg_advisory_xact_lock(
      hashtext(new.tenant_id::text),
      hashtext(v_conciliacao_id::text)
    );

    v_fingerprint := private.tiss_email_conciliacao_fingerprint(new.tenant_id, v_conciliacao_id);
    if v_fingerprint is null then
      continue;
    end if;

    select exists (
      select 1
      from public.tiss_email_notificacoes e
      where e.tenant_id = new.tenant_id
        and v_conciliacao_id = any(e.conciliacao_ids)
        and e.conciliacao_fingerprints ->> v_conciliacao_id::text = v_fingerprint
    ) into v_duplicado;

    if v_duplicado then
      continue;
    end if;

    v_ids_notificar := array_append(v_ids_notificar, v_conciliacao_id);
    v_fingerprints := v_fingerprints || jsonb_build_object(v_conciliacao_id::text, v_fingerprint);
  end loop;

  if cardinality(v_ids_notificar) = 0 then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtext(new.tenant_id::text), hashtext('tiss-email-batch'));

  select e.*
  into v_existing
  from public.tiss_email_notificacoes e
  where e.tenant_id = new.tenant_id
    and e.status = 'pendente'
    and e.destinatarios_enviados = 0
    and e.created_at >= now() - interval '10 minutes'
    and e.proxima_tentativa_em > now()
  order by e.created_at desc
  limit 1
  for update;

  if found then
    update public.tiss_email_notificacoes e
    set conciliacao_ids = (
          select coalesce(array_agg(distinct x), '{}'::uuid[])
          from unnest(e.conciliacao_ids || v_ids_notificar) as x
        ),
        conciliacao_fingerprints = coalesce(e.conciliacao_fingerprints, '{}'::jsonb) || v_fingerprints,
        tiss_mensagem_ids = (
          select coalesce(array_agg(distinct x), '{}'::uuid[])
          from unnest(e.tiss_mensagem_ids || array[new.id]) as x
        ),
        tipo_mensagem = case
          when coalesce(e.tipo_mensagem, '') = coalesce(new.tipo_mensagem, '') then e.tipo_mensagem
          else 'MULTIPLOS'
        end,
        numero_demonstrativo = case
          when e.numero_demonstrativo is not distinct from new.numero_demonstrativo then e.numero_demonstrativo
          else null
        end,
        proxima_tentativa_em = now() + interval '75 seconds',
        updated_at = now()
    where e.id = v_existing.id;
  else
    insert into public.tiss_email_notificacoes (
      tenant_id, tiss_mensagem_id, tiss_mensagem_ids,
      conciliacao_ids, conciliacao_fingerprints,
      tipo_mensagem, numero_demonstrativo,
      status, proxima_tentativa_em, updated_at
    ) values (
      new.tenant_id, new.id, array[new.id],
      v_ids_notificar, v_fingerprints,
      new.tipo_mensagem, new.numero_demonstrativo,
      'pendente', now() + interval '75 seconds', now()
    )
    on conflict (tiss_mensagem_id) do update
    set conciliacao_ids = excluded.conciliacao_ids,
        conciliacao_fingerprints = excluded.conciliacao_fingerprints,
        tiss_mensagem_ids = excluded.tiss_mensagem_ids,
        tipo_mensagem = excluded.tipo_mensagem,
        numero_demonstrativo = excluded.numero_demonstrativo,
        proxima_tentativa_em = excluded.proxima_tentativa_em,
        updated_at = now()
    where public.tiss_email_notificacoes.status <> 'enviado';
  end if;

  return new;
end;
$$;

revoke all on function private.enqueue_tiss_email_notificacao()
  from public, anon, authenticated;

do $$
declare
  v_job_id bigint;
begin
  select jobid into v_job_id
  from cron.job
  where jobname = 'medsync-tiss-email-retry'
  limit 1;

  if v_job_id is not null then
    perform cron.alter_job(v_job_id, schedule := '* * * * *');
  else
    perform cron.schedule(
      'medsync-tiss-email-retry',
      '* * * * *',
      $cron$select private.dispatch_tiss_email_notificacoes_pendentes();$cron$
    );
  end if;
end $$;
