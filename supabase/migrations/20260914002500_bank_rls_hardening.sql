-- Endurecimento explícito da camada bancária.
-- RLS continua sendo a barreira principal; estes REVOKEs reduzem a superfície
-- disponível ao papel authenticated para operações que não fazem parte do fluxo.

revoke delete on table public.bank_imports from authenticated;
revoke update, delete on table public.bank_movements from authenticated;
revoke delete on table public.bank_match_decisions from authenticated;
revoke update, delete on table public.bank_match_audit from authenticated;

-- A trilha de auditoria é append-only. Somente SELECT/INSERT permanecem possíveis
-- e ainda dependem das policies de tenant já definidas.
comment on table public.bank_match_audit is
  'Trilha append-only das decisões bancárias. UPDATE/DELETE revogados para authenticated; não confirma pagamento.';

-- O usuário autenticado só precisa executar as RPCs públicas previstas.
revoke all on function public.register_bank_import(uuid,text,text,text,jsonb,jsonb) from public, anon;
revoke all on function public.register_bank_match_decision(uuid,uuid,uuid,text,numeric,jsonb,text) from public, anon;
grant execute on function public.register_bank_import(uuid,text,text,text,jsonb,jsonb) to authenticated;
grant execute on function public.register_bank_match_decision(uuid,uuid,uuid,text,numeric,jsonb,text) to authenticated;
