-- Evita enviar repetidamente o mesmo lote quando retornos TISS tecnicamente
-- diferentes não alteram o estado operacional/financeiro da conciliação.
--
-- A idempotência por tiss_mensagem_id continua existindo. Esta camada adicional
-- deduplica por conciliação + fingerprint do estado realmente aplicado. Se um
-- retorno posterior mudar valores, status, guias ou recursos, o fingerprint muda
-- e um novo e-mail é permitido.

alter table public.tiss_email_notificacoes
  add column if not exists conciliacao_fingerprints jsonb not null default '{}'::jsonb;

comment on column public.tiss_email_notificacoes.conciliacao_fingerprints is
  'Mapa conciliação_id -> fingerprint do estado aplicado usado para evitar e-mails repetidos do mesmo lote sem mudança real.';

create or replace function private.tiss_email_conciliacao_fingerprint(
  p_tenant_id uuid,
  p_conciliacao_id uuid
)
returns text
language sql
stable
set search_path = pg_catalog, public, private
as $$
  with c as (
    select
      id,
      numero_lote,
      protocolo,
      data_competencia,
      status,
      valor_cobrado,
      valor_pago,
      valor_glosa,
      valor_glosa_aceito,
      valor_tributos,
      valor_recurso,
      valor_recurso_deferido,
      valor_recurso_indeferido,
      valor_recurso_em_aberto,
      data_pagamento_realizada
    from public.conciliacoes
    where tenant_id = p_tenant_id
      and id = p_conciliacao_id
  ),
  g as (
    select
      count(*)::integer as total,
      count(*) filter (where coalesce(valor_glosa_guia, 0) > 0)::integer as com_glosa,
      coalesce(sum(valor_glosa_guia), 0)::numeric as valor_glosa,
      coalesce(sum(valor_pago_guia), 0)::numeric as valor_pago
    from public.guias_tiss
    where tenant_id = p_tenant_id
      and conciliacao_id = p_conciliacao_id
  ),
  r as (
    select
      count(*)::integer as total,
      coalesce(sum(valor_solicitado), 0)::numeric as solicitado,
      coalesce(sum(valor_deferido), 0)::numeric as deferido,
      coalesce(sum(valor_indeferido), 0)::numeric as indeferido,
      coalesce(sum(greatest(
        coalesce(valor_solicitado, 0) - coalesce(valor_deferido, 0) - coalesce(valor_indeferido, 0),
        0
      )), 0)::numeric as em_aberto
    from public.recursos
    where tenant_id = p_tenant_id
      and conciliacao_id = p_conciliacao_id
  )
  select md5(jsonb_build_object(
    'numero_lote', coalesce(c.numero_lote, ''),
    'protocolo', coalesce(c.protocolo, ''),
    'competencia', coalesce(c.data_competencia::text, ''),
    'status', coalesce(c.status, ''),
    'valor_cobrado', round(coalesce(c.valor_cobrado, 0)::numeric, 2),
    'valor_pago', round(coalesce(c.valor_pago, 0)::numeric, 2),
    'valor_glosa', round(coalesce(c.valor_glosa, 0)::numeric, 2),
    'valor_glosa_aceito', round(coalesce(c.valor_glosa_aceito, 0)::numeric, 2),
    'valor_tributos', round(coalesce(c.valor_tributos, 0)::numeric, 2),
    'valor_recurso', round(coalesce(c.valor_recurso, 0)::numeric, 2),
    'valor_recurso_deferido', round(coalesce(c.valor_recurso_deferido, 0)::numeric, 2),
    'valor_recurso_indeferido', round(coalesce(c.valor_recurso_indeferido, 0)::numeric, 2),
    'valor_recurso_em_aberto', round(coalesce(c.valor_recurso_em_aberto, 0)::numeric, 2),
    'data_pagamento_realizada', coalesce(c.data_pagamento_realizada::text, ''),
    'guias_total', g.total,
    'guias_com_glosa', g.com_glosa,
    'guias_valor_glosa', round(g.valor_glosa, 2),
    'guias_valor_pago', round(g.valor_pago, 2),
    'recursos_total', r.total,
    'recursos_solicitado', round(r.solicitado, 2),
    'recursos_deferido', round(r.deferido, 2),
    'recursos_indeferido', round(r.indeferido, 2),
    'recursos_em_aberto', round(r.em_aberto, 2)
  )::text)
  from c cross join g cross join r;
$$;

revoke all on function private.tiss_email_conciliacao_fingerprint(uuid, uuid)
  from public, anon, authenticated;

-- Backfill conservador: somente associa o estado atual a eventos cujo lote foi
-- atualizado praticamente no mesmo instante do e-mail. Isso permite parar a
-- repetição já observada sem assumir que eventos históricos antigos representam
-- o estado financeiro atual.
with event_fingerprints as (
  select
    e.id,
    jsonb_object_agg(x.conciliacao_id::text, x.fingerprint) as fingerprints
  from public.tiss_email_notificacoes e
  cross join lateral (
    select
      cid as conciliacao_id,
      private.tiss_email_conciliacao_fingerprint(e.tenant_id, cid) as fingerprint
    from unnest(e.conciliacao_ids) as cid
    join public.conciliacoes c
      on c.id = cid
     and c.tenant_id = e.tenant_id
     and c.updated_at between e.created_at - interval '5 minutes' and e.created_at + interval '5 minutes'
  ) x
  where x.fingerprint is not null
  group by e.id
)
update public.tiss_email_notificacoes e
set conciliacao_fingerprints = coalesce(e.conciliacao_fingerprints, '{}'::jsonb) || f.fingerprints,
    updated_at = now()
from event_fingerprints f
where e.id = f.id;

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
  v_evento_id uuid;
  v_dispatch_token text;
  v_item text;
  v_application_ids jsonb;
  v_conciliacao_id uuid;
  v_fingerprint text;
  v_duplicado boolean;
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

  -- A trava transacional impede duas mensagens simultâneas de enfileirarem o
  -- mesmo estado do mesmo lote antes de uma enxergar o evento da outra.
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

  insert into public.tiss_email_notificacoes (
    tenant_id, tiss_mensagem_id, conciliacao_ids, conciliacao_fingerprints,
    tipo_mensagem, numero_demonstrativo, status, proxima_tentativa_em, updated_at
  ) values (
    new.tenant_id, new.id, v_ids_notificar, v_fingerprints,
    new.tipo_mensagem, new.numero_demonstrativo, 'pendente', now(), now()
  )
  on conflict (tiss_mensagem_id) do update
  set conciliacao_ids = excluded.conciliacao_ids,
      conciliacao_fingerprints = excluded.conciliacao_fingerprints,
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

revoke all on function private.enqueue_tiss_email_notificacao()
  from public, anon, authenticated;
