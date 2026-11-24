-- TISS tabela 00 (tabela propria da operadora) e representada por inteiro 0
-- no de-para clinico. Preservar os demais codigos positivos ja aceitos.
alter table public.clinica_tabela_depara_tuss
  drop constraint if exists clinica_tabela_depara_tuss_tabela_tuss_check;

alter table public.clinica_tabela_depara_tuss
  add constraint clinica_tabela_depara_tuss_tabela_tuss_check
  check (tabela_tuss >= 0);

comment on column public.clinica_tabela_depara_tuss.tabela_tuss is
  'Codigo da tabela TISS: 00 e armazenado como inteiro 0; 22 representa procedimentos, demais codigos numericos preservados.';
