-- Hardening do workspace Clinica ambulatorial.
-- Mantem o escopo restrito aos objetos clinica_* alterados neste passe.

-- Funcao interna de trigger: nao deve ser exposta como RPC a clientes.
revoke all on function public.validar_habilitacao_tiss_clinica_profissional_internal()
  from public, anon, authenticated;

-- FKs das novas estruturas do prontuario/workspace.
create index if not exists clinica_triagens_paciente_fk_idx
  on public.clinica_triagens (paciente_id);
create index if not exists clinica_triagens_created_by_fk_idx
  on public.clinica_triagens (created_by)
  where created_by is not null;

create index if not exists clinica_anamneses_atendimento_fk_idx
  on public.clinica_anamneses (atendimento_id);
create index if not exists clinica_anamneses_paciente_fk_idx
  on public.clinica_anamneses (paciente_id);
create index if not exists clinica_anamneses_created_by_fk_idx
  on public.clinica_anamneses (created_by)
  where created_by is not null;

create index if not exists clinica_avaliacoes_atendimento_fk_idx
  on public.clinica_avaliacoes_interprofissionais (atendimento_id);
create index if not exists clinica_avaliacoes_paciente_fk_idx
  on public.clinica_avaliacoes_interprofissionais (paciente_id);
create index if not exists clinica_avaliacoes_created_by_fk_idx
  on public.clinica_avaliacoes_interprofissionais (created_by)
  where created_by is not null;

create index if not exists clinica_documentos_atendimento_fk_idx
  on public.clinica_documentos_clinicos (atendimento_id);
create index if not exists clinica_documentos_paciente_fk_idx
  on public.clinica_documentos_clinicos (paciente_id);
create index if not exists clinica_documentos_created_by_fk_idx
  on public.clinica_documentos_clinicos (created_by)
  where created_by is not null;

create index if not exists clinica_autorizacao_itens_atendimento_fk_idx
  on public.clinica_autorizacao_itens (atendimento_id);
create index if not exists clinica_autorizacao_itens_created_by_fk_idx
  on public.clinica_autorizacao_itens (created_by)
  where created_by is not null;

-- clinica_exames passou a ter dois papeis profissionais (solicitante e laudador).
-- O laudador ja possui indice na migration anterior; cobre tambem o solicitante.
create index if not exists clinica_exames_profissional_fk_idx
  on public.clinica_exames (profissional_id)
  where profissional_id is not null;

comment on function public.validar_habilitacao_tiss_clinica_profissional_internal() is
  'Trigger interno de validacao cadastral TISS do profissional; EXECUTE direto por API foi revogado.';
