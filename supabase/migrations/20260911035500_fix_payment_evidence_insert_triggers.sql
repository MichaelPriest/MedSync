-- Corrige a validação de evidência do guard financeiro em INSERT/UPDATE.
--
-- `guias_tiss.demonstrativo_pagamento` possui default `{}`. A primeira versão
-- do guard considerava qualquer JSON diferente de `null` como evidência e,
-- por isso, um objeto vazio podia liberar indevidamente um pagamento no INSERT.
-- Esta migration exige conteúdo real também nos campos JSON de demonstrativo
-- e mantém triggers separados de INSERT/UPDATE para tornar os eventos explícitos.

create or replace function public.guard_conciliacao_payment_evidence()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  old_history jsonb;
  new_history jsonb := coalesce(new.historico_pagamentos, '[]'::jsonb);
  history_evidence boolean := false;
  metadata_evidence boolean := false;
begin
  if tg_op = 'INSERT' then
    history_evidence :=
      new_history <> '[]'::jsonb
      and new_history <> '{}'::jsonb
      and new_history <> 'null'::jsonb;

    metadata_evidence :=
      nullif(btrim(coalesce(new.metadata ->> 'ultimo_demonstrativo_pagamento_tiss', '')), '') is not null
      or nullif(btrim(coalesce(new.metadata ->> 'ultimo_pagamento_tiss_mensagem_id', '')), '') is not null
      or (
        new.metadata -> 'demonstrativos_pagamento' is not null
        and new.metadata -> 'demonstrativos_pagamento' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      )
      or (
        new.metadata -> 'demonstrativo_pagamento' is not null
        and new.metadata -> 'demonstrativo_pagamento' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      )
      or (
        new.metadata -> 'demonstrativo_importado' is not null
        and new.metadata -> 'demonstrativo_importado' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      );

    if not (history_evidence or metadata_evidence)
      and (
        coalesce(new.valor_pago, 0) > 0.01
        or new.data_pagamento_realizada is not null
        or coalesce(new.status, '') in ('conciliada', 'conciliada_com_glosa')
      )
    then
      new.valor_pago := 0;
      new.data_pagamento_realizada := null;
      if coalesce(new.status, '') in ('conciliada', 'conciliada_com_glosa') then
        new.status := 'processada';
      end if;
      new.metadata := coalesce(new.metadata, '{}'::jsonb) || jsonb_build_object(
        'payment_integrity_guard',
        jsonb_build_object('sanitized_insert', true, 'sanitized_at', now())
      );
    end if;

    return new;
  end if;

  if not (
    old.valor_pago is distinct from new.valor_pago
    or old.data_pagamento_realizada is distinct from new.data_pagamento_realizada
  ) then
    return new;
  end if;

  old_history := coalesce(old.historico_pagamentos, '[]'::jsonb);

  history_evidence :=
    old_history is distinct from new_history
    and new_history <> '[]'::jsonb
    and new_history <> '{}'::jsonb
    and new_history <> 'null'::jsonb;

  metadata_evidence :=
    (
      nullif(btrim(coalesce(new.metadata ->> 'ultimo_demonstrativo_pagamento_tiss', '')), '') is not null
      and (old.metadata ->> 'ultimo_demonstrativo_pagamento_tiss') is distinct from (new.metadata ->> 'ultimo_demonstrativo_pagamento_tiss')
    )
    or (
      nullif(btrim(coalesce(new.metadata ->> 'ultimo_pagamento_tiss_mensagem_id', '')), '') is not null
      and (old.metadata ->> 'ultimo_pagamento_tiss_mensagem_id') is distinct from (new.metadata ->> 'ultimo_pagamento_tiss_mensagem_id')
    )
    or (
      new.metadata -> 'demonstrativos_pagamento' is not null
      and new.metadata -> 'demonstrativos_pagamento' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      and (old.metadata -> 'demonstrativos_pagamento') is distinct from (new.metadata -> 'demonstrativos_pagamento')
    )
    or (
      new.metadata -> 'demonstrativo_pagamento' is not null
      and new.metadata -> 'demonstrativo_pagamento' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      and (old.metadata -> 'demonstrativo_pagamento') is distinct from (new.metadata -> 'demonstrativo_pagamento')
    )
    or (
      new.metadata -> 'demonstrativo_importado' is not null
      and new.metadata -> 'demonstrativo_importado' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      and (old.metadata -> 'demonstrativo_importado') is distinct from (new.metadata -> 'demonstrativo_importado')
    );

  if not (history_evidence or metadata_evidence) then
    if old.valor_pago is not distinct from new.valor_pago
      and old.data_pagamento_realizada is distinct from new.data_pagamento_realizada
      and coalesce(old.status, '') not in ('conciliada', 'conciliada_com_glosa')
      and coalesce(new.status, '') in ('conciliada', 'conciliada_com_glosa')
    then
      new.data_pagamento_realizada := old.data_pagamento_realizada;
      return new;
    end if;

    raise exception using
      errcode = '23514',
      message = 'Pagamento só pode ser alterado por demonstrativo de pagamento TISS.',
      detail = 'Atualização bloqueada: valor_pago/data_pagamento_realizada sem evidência persistida de demonstrativo.';
  end if;

  return new;
end;
$$;

create or replace function public.guard_guia_tiss_payment_evidence()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  old_history jsonb;
  new_history jsonb := coalesce(new.historico_pagamentos, '[]'::jsonb);
  history_evidence boolean := false;
  demonstrative_evidence boolean := false;
  metadata_evidence boolean := false;
begin
  if tg_op = 'INSERT' then
    history_evidence :=
      new_history <> '[]'::jsonb
      and new_history <> '{}'::jsonb
      and new_history <> 'null'::jsonb;

    demonstrative_evidence :=
      new.demonstrativo_pagamento is not null
      and new.demonstrativo_pagamento not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb);

    metadata_evidence :=
      nullif(btrim(coalesce(new.metadata ->> 'ultimo_pagamento_tiss_mensagem_id', '')), '') is not null
      or nullif(btrim(coalesce(new.metadata ->> 'pagamento_tiss_atualizado_em', '')), '') is not null
      or (
        new.metadata -> 'historico_demonstrativos' is not null
        and new.metadata -> 'historico_demonstrativos' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      )
      or (
        new.metadata -> 'ultimo_demonstrativo' is not null
        and new.metadata -> 'ultimo_demonstrativo' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      )
      or (
        new.metadata -> 'pagamentos_recurso' is not null
        and new.metadata -> 'pagamentos_recurso' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      );

    if not (history_evidence or demonstrative_evidence or metadata_evidence)
      and (
        coalesce(new.valor_pago_guia, 0) > 0.01
        or new.data_pagamento is not null
        or new.data_pagamento_realizada is not null
        or coalesce(new.status_conciliacao, '') = 'conciliada'
      )
    then
      new.valor_pago_guia := 0;
      new.data_pagamento := null;
      new.data_pagamento_realizada := null;
      if coalesce(new.status_conciliacao, '') = 'conciliada' then
        new.status_conciliacao := 'pendente';
      end if;
      new.metadata := coalesce(new.metadata, '{}'::jsonb) || jsonb_build_object(
        'payment_integrity_guard',
        jsonb_build_object('sanitized_insert', true, 'sanitized_at', now())
      );
    end if;

    return new;
  end if;

  if not (
    old.valor_pago_guia is distinct from new.valor_pago_guia
    or old.data_pagamento is distinct from new.data_pagamento
    or old.data_pagamento_realizada is distinct from new.data_pagamento_realizada
  ) then
    return new;
  end if;

  old_history := coalesce(old.historico_pagamentos, '[]'::jsonb);

  history_evidence :=
    old_history is distinct from new_history
    and new_history <> '[]'::jsonb
    and new_history <> '{}'::jsonb
    and new_history <> 'null'::jsonb;

  demonstrative_evidence :=
    new.demonstrativo_pagamento is not null
    and new.demonstrativo_pagamento not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
    and old.demonstrativo_pagamento is distinct from new.demonstrativo_pagamento;

  metadata_evidence :=
    (
      nullif(btrim(coalesce(new.metadata ->> 'ultimo_pagamento_tiss_mensagem_id', '')), '') is not null
      and (old.metadata ->> 'ultimo_pagamento_tiss_mensagem_id') is distinct from (new.metadata ->> 'ultimo_pagamento_tiss_mensagem_id')
    )
    or (
      nullif(btrim(coalesce(new.metadata ->> 'pagamento_tiss_atualizado_em', '')), '') is not null
      and (old.metadata ->> 'pagamento_tiss_atualizado_em') is distinct from (new.metadata ->> 'pagamento_tiss_atualizado_em')
    )
    or (
      new.metadata -> 'historico_demonstrativos' is not null
      and new.metadata -> 'historico_demonstrativos' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      and (old.metadata -> 'historico_demonstrativos') is distinct from (new.metadata -> 'historico_demonstrativos')
    )
    or (
      new.metadata -> 'ultimo_demonstrativo' is not null
      and new.metadata -> 'ultimo_demonstrativo' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      and (old.metadata -> 'ultimo_demonstrativo') is distinct from (new.metadata -> 'ultimo_demonstrativo')
    )
    or (
      new.metadata -> 'pagamentos_recurso' is not null
      and new.metadata -> 'pagamentos_recurso' not in ('null'::jsonb, '{}'::jsonb, '[]'::jsonb)
      and (old.metadata -> 'pagamentos_recurso') is distinct from (new.metadata -> 'pagamentos_recurso')
    );

  if not (history_evidence or demonstrative_evidence or metadata_evidence) then
    raise exception using
      errcode = '23514',
      message = 'Pagamento da guia só pode ser alterado por demonstrativo de pagamento TISS.',
      detail = 'Atualização bloqueada: valor_pago_guia/data de pagamento sem evidência persistida de demonstrativo.';
  end if;

  return new;
end;
$$;

-- Eventos separados deixam explícito que INSERT sempre passa pela validação,
-- enquanto UPDATE continua limitado aos campos financeiros protegidos.
drop trigger if exists trg_guard_conciliacao_payment_evidence on public.conciliacoes;
drop trigger if exists trg_guard_conciliacao_payment_evidence_insert on public.conciliacoes;
drop trigger if exists trg_guard_conciliacao_payment_evidence_update on public.conciliacoes;

create trigger trg_guard_conciliacao_payment_evidence_insert
before insert on public.conciliacoes
for each row
execute function public.guard_conciliacao_payment_evidence();

create trigger trg_guard_conciliacao_payment_evidence_update
before update of valor_pago, data_pagamento_realizada on public.conciliacoes
for each row
execute function public.guard_conciliacao_payment_evidence();

drop trigger if exists trg_guard_guia_tiss_payment_evidence on public.guias_tiss;
drop trigger if exists trg_guard_guia_tiss_payment_evidence_insert on public.guias_tiss;
drop trigger if exists trg_guard_guia_tiss_payment_evidence_update on public.guias_tiss;

create trigger trg_guard_guia_tiss_payment_evidence_insert
before insert on public.guias_tiss
for each row
execute function public.guard_guia_tiss_payment_evidence();

create trigger trg_guard_guia_tiss_payment_evidence_update
before update of valor_pago_guia, data_pagamento, data_pagamento_realizada on public.guias_tiss
for each row
execute function public.guard_guia_tiss_payment_evidence();
