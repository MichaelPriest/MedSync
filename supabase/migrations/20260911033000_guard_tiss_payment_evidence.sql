-- Grupo 2 da auditoria: integridade financeira.
--
-- Pagamento não pode ser inferido a partir de status, previsão, fechamento ou
-- ação manual de guia. Alterações dos campos de pagamento precisam acompanhar
-- evidência persistida de demonstrativo TISS (histórico, demonstrativo ou
-- marcador de retorno WebService).
--
-- O guard não altera dados existentes; ele protege somente UPDATEs futuros.
-- O fechamento legado que tenta preencher a data real com CURRENT_DATE é
-- mantido funcional, mas a data fabricada é descartada e o valor anterior é
-- preservado.

create or replace function public.guard_conciliacao_payment_evidence()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  old_history jsonb := coalesce(old.historico_pagamentos, '[]'::jsonb);
  new_history jsonb := coalesce(new.historico_pagamentos, '[]'::jsonb);
  history_evidence boolean := false;
  metadata_evidence boolean := false;
begin
  if not (
    old.valor_pago is distinct from new.valor_pago
    or old.data_pagamento_realizada is distinct from new.data_pagamento_realizada
  ) then
    return new;
  end if;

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
      and new.metadata -> 'demonstrativos_pagamento' <> 'null'::jsonb
      and (old.metadata -> 'demonstrativos_pagamento') is distinct from (new.metadata -> 'demonstrativos_pagamento')
    )
    or (
      new.metadata -> 'demonstrativo_pagamento' is not null
      and new.metadata -> 'demonstrativo_pagamento' <> 'null'::jsonb
      and (old.metadata -> 'demonstrativo_pagamento') is distinct from (new.metadata -> 'demonstrativo_pagamento')
    )
    or (
      new.metadata -> 'demonstrativo_importado' is not null
      and new.metadata -> 'demonstrativo_importado' <> 'null'::jsonb
      and (old.metadata -> 'demonstrativo_importado') is distinct from (new.metadata -> 'demonstrativo_importado')
    );

  if not (history_evidence or metadata_evidence) then
    -- Compatibilidade temporária com o botão legado de finalizar: ele altera o
    -- status e tentava gravar "hoje" como data real. O fechamento continua,
    -- porém a data real somente poderá vir de um demonstrativo de pagamento.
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
  old_history jsonb := coalesce(old.historico_pagamentos, '[]'::jsonb);
  new_history jsonb := coalesce(new.historico_pagamentos, '[]'::jsonb);
  history_evidence boolean := false;
  demonstrative_evidence boolean := false;
  metadata_evidence boolean := false;
begin
  if not (
    old.valor_pago_guia is distinct from new.valor_pago_guia
    or old.data_pagamento is distinct from new.data_pagamento
    or old.data_pagamento_realizada is distinct from new.data_pagamento_realizada
  ) then
    return new;
  end if;

  history_evidence :=
    old_history is distinct from new_history
    and new_history <> '[]'::jsonb
    and new_history <> '{}'::jsonb
    and new_history <> 'null'::jsonb;

  demonstrative_evidence :=
    new.demonstrativo_pagamento is not null
    and new.demonstrativo_pagamento <> 'null'::jsonb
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
      and new.metadata -> 'historico_demonstrativos' <> 'null'::jsonb
      and (old.metadata -> 'historico_demonstrativos') is distinct from (new.metadata -> 'historico_demonstrativos')
    )
    or (
      new.metadata -> 'ultimo_demonstrativo' is not null
      and new.metadata -> 'ultimo_demonstrativo' <> 'null'::jsonb
      and (old.metadata -> 'ultimo_demonstrativo') is distinct from (new.metadata -> 'ultimo_demonstrativo')
    )
    or (
      new.metadata -> 'pagamentos_recurso' is not null
      and new.metadata -> 'pagamentos_recurso' <> 'null'::jsonb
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

drop trigger if exists trg_guard_conciliacao_payment_evidence on public.conciliacoes;
create trigger trg_guard_conciliacao_payment_evidence
before update of valor_pago, data_pagamento_realizada on public.conciliacoes
for each row
execute function public.guard_conciliacao_payment_evidence();

drop trigger if exists trg_guard_guia_tiss_payment_evidence on public.guias_tiss;
create trigger trg_guard_guia_tiss_payment_evidence
before update of valor_pago_guia, data_pagamento, data_pagamento_realizada on public.guias_tiss
for each row
execute function public.guard_guia_tiss_payment_evidence();

comment on function public.guard_conciliacao_payment_evidence() is
  'Bloqueia alteração de pagamento da conciliação sem evidência persistida de demonstrativo TISS.';
comment on function public.guard_guia_tiss_payment_evidence() is
  'Bloqueia alteração de pagamento da guia sem evidência persistida de demonstrativo TISS.';
