-- Indices finais para o fluxo de exames/laudos usado pelo workspace ambulatorial.

create index if not exists clinica_exames_atendimento_fk_idx
  on public.clinica_exames (atendimento_id);

create index if not exists clinica_exames_created_by_fk_idx
  on public.clinica_exames (created_by)
  where created_by is not null;
