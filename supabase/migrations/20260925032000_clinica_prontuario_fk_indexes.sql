-- Índices de suporte às FKs introduzidas pelo prontuário ambulatorial.
-- Evitam varreduras desnecessárias em cascatas, joins e validações relacionais.

create index if not exists clinica_paciente_alertas_paciente_fk_idx
  on public.clinica_paciente_alertas (paciente_id);
create index if not exists clinica_paciente_alertas_atendimento_fk_idx
  on public.clinica_paciente_alertas (atendimento_id)
  where atendimento_id is not null;
create index if not exists clinica_paciente_alertas_profissional_fk_idx
  on public.clinica_paciente_alertas (profissional_id)
  where profissional_id is not null;
create index if not exists clinica_paciente_alertas_created_by_fk_idx
  on public.clinica_paciente_alertas (created_by)
  where created_by is not null;

create index if not exists clinica_diagnosticos_paciente_fk_idx
  on public.clinica_diagnosticos (paciente_id);
create index if not exists clinica_diagnosticos_atendimento_fk_idx
  on public.clinica_diagnosticos (atendimento_id);
create index if not exists clinica_diagnosticos_profissional_fk_idx
  on public.clinica_diagnosticos (profissional_id)
  where profissional_id is not null;
create index if not exists clinica_diagnosticos_created_by_fk_idx
  on public.clinica_diagnosticos (created_by)
  where created_by is not null;

create index if not exists clinica_encerramentos_paciente_fk_idx
  on public.clinica_atendimento_encerramentos (paciente_id);
create index if not exists clinica_encerramentos_profissional_fk_idx
  on public.clinica_atendimento_encerramentos (profissional_id)
  where profissional_id is not null;
create index if not exists clinica_encerramentos_created_by_fk_idx
  on public.clinica_atendimento_encerramentos (created_by)
  where created_by is not null;
