-- O Financeiro da Clínica passa a reutilizar o motor financeiro já existente.
-- Não apaga tabelas ou histórico: apenas interrompe novas materializações paralelas
-- em clinica_financeiro_titulos a partir de lotes TISS.

drop trigger if exists trg_clinica_financeiro_sync_lote_tiss
  on public.clinica_lotes_tiss;

comment on table public.clinica_financeiro_titulos is
  'LEGADO: não é mais fonte autoritativa do financeiro de convênios da Clínica. Use conciliacoes/guias_tiss/glosas/recursos. Registros existentes são preservados para histórico.';

comment on table public.clinica_financeiro_movimentos is
  'LEGADO: não receber novas baixas de convênios da Clínica. Pagamentos devem seguir o fluxo oficial da Conciliação e suas evidências.';
