-- Separa semanticamente previsão de pagamento da data efetivamente retornada pelo TISS.
-- O processador pode receber dataPagamento real no Demonstrativo de Pagamento; essa
-- data deve alimentar data_pagamento_realizada/historico_pagamentos, sem sobrescrever
-- data_pagamento, que permanece sendo a previsão operacional.

create or replace function public.preserve_conciliacao_payment_prediction_on_tiss()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  has_tiss_payment_evidence boolean := false;
begin
  if old.data_pagamento is not distinct from new.data_pagamento then
    return new;
  end if;

  has_tiss_payment_evidence :=
    (
      coalesce(old.historico_pagamentos, '[]'::jsonb)
        is distinct from coalesce(new.historico_pagamentos, '[]'::jsonb)
      and coalesce(new.historico_pagamentos, '[]'::jsonb) <> '[]'::jsonb
    )
    or (
      (old.metadata ->> 'ultimo_demonstrativo_pagamento_tiss')
        is distinct from (new.metadata ->> 'ultimo_demonstrativo_pagamento_tiss')
      and nullif(btrim(coalesce(new.metadata ->> 'ultimo_demonstrativo_pagamento_tiss', '')), '') is not null
    )
    or (
      (old.metadata -> 'demonstrativos_pagamento')
        is distinct from (new.metadata -> 'demonstrativos_pagamento')
      and new.metadata -> 'demonstrativos_pagamento' is not null
    );

  if has_tiss_payment_evidence
     and new.data_pagamento_realizada is not null
  then
    new.data_pagamento := old.data_pagamento;
  end if;

  return new;
end;
$$;

create or replace function public.preserve_guia_payment_prediction_on_tiss()
returns trigger
language plpgsql
set search_path = pg_catalog, public
as $$
declare
  has_tiss_payment_evidence boolean := false;
begin
  if old.data_pagamento is not distinct from new.data_pagamento then
    return new;
  end if;

  has_tiss_payment_evidence :=
    (
      (old.metadata ->> 'ultimo_pagamento_tiss_mensagem_id')
        is distinct from (new.metadata ->> 'ultimo_pagamento_tiss_mensagem_id')
      and nullif(btrim(coalesce(new.metadata ->> 'ultimo_pagamento_tiss_mensagem_id', '')), '') is not null
    )
    or (
      (old.metadata ->> 'pagamento_tiss_atualizado_em')
        is distinct from (new.metadata ->> 'pagamento_tiss_atualizado_em')
      and nullif(btrim(coalesce(new.metadata ->> 'pagamento_tiss_atualizado_em', '')), '') is not null
    )
    or (
      coalesce(old.historico_pagamentos, '[]'::jsonb)
        is distinct from coalesce(new.historico_pagamentos, '[]'::jsonb)
      and coalesce(new.historico_pagamentos, '[]'::jsonb) <> '[]'::jsonb
    );

  if has_tiss_payment_evidence
     and new.data_pagamento_realizada is not null
  then
    new.data_pagamento := old.data_pagamento;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_00_preserve_conciliacao_payment_prediction_on_tiss on public.conciliacoes;
create trigger trg_00_preserve_conciliacao_payment_prediction_on_tiss
before update of data_pagamento, data_pagamento_realizada, historico_pagamentos, metadata on public.conciliacoes
for each row
execute function public.preserve_conciliacao_payment_prediction_on_tiss();

drop trigger if exists trg_00_preserve_guia_payment_prediction_on_tiss on public.guias_tiss;
create trigger trg_00_preserve_guia_payment_prediction_on_tiss
before update of data_pagamento, data_pagamento_realizada, historico_pagamentos, metadata on public.guias_tiss
for each row
execute function public.preserve_guia_payment_prediction_on_tiss();

comment on function public.preserve_conciliacao_payment_prediction_on_tiss() is
  'Preserva data_pagamento como previsão quando um retorno TISS grava a data real de pagamento.';
comment on function public.preserve_guia_payment_prediction_on_tiss() is
  'Preserva data_pagamento como previsão da guia quando um retorno TISS grava a data real de pagamento.';
