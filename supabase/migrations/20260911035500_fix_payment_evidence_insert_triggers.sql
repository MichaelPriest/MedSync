-- Corrige a ativação do guard de pagamento em INSERT.
--
-- Embora PostgreSQL aceite `INSERT OR UPDATE OF ...`, o teste transacional em
-- produção mostrou que o evento INSERT da guia não estava passando pelo guard.
-- Mantemos as funções já instaladas e separamos os eventos para tornar a
-- execução explícita e verificável.

-- Conciliações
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

-- Guias TISS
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
