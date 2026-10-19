-- Dados TISS do atendimento ambulatorial.
-- Mantém o domínio regulatório necessário ao faturamento sem abrir fluxo hospitalar.

alter table public.clinica_atendimentos
  add column if not exists tiss_tipo_atendimento text,
  add column if not exists tiss_indicador_acidente text,
  add column if not exists tiss_tipo_consulta text,
  add column if not exists tiss_motivo_encerramento text,
  add column if not exists tiss_cobertura_especial text,
  add column if not exists tiss_regime_atendimento text,
  add column if not exists tiss_saude_ocupacional text,
  add column if not exists atendimento_rn boolean not null default false;

alter table public.clinica_atendimentos
  drop constraint if exists clinica_atendimentos_tiss_tipo_atendimento_check,
  drop constraint if exists clinica_atendimentos_tiss_indicador_acidente_check,
  drop constraint if exists clinica_atendimentos_tiss_tipo_consulta_check,
  drop constraint if exists clinica_atendimentos_tiss_motivo_encerramento_check,
  drop constraint if exists clinica_atendimentos_tiss_cobertura_especial_check,
  drop constraint if exists clinica_atendimentos_tiss_regime_atendimento_check,
  drop constraint if exists clinica_atendimentos_tiss_saude_ocupacional_check;

alter table public.clinica_atendimentos
  add constraint clinica_atendimentos_tiss_tipo_atendimento_check
    check (
      tiss_tipo_atendimento is null
      or tiss_tipo_atendimento in ('01','02','03','04','08','09','10','13','23')
    ),
  add constraint clinica_atendimentos_tiss_indicador_acidente_check
    check (
      tiss_indicador_acidente is null
      or tiss_indicador_acidente in ('0','1','2','9')
    ),
  add constraint clinica_atendimentos_tiss_tipo_consulta_check
    check (
      tiss_tipo_consulta is null
      or tiss_tipo_consulta in ('1','2','3','4')
    ),
  add constraint clinica_atendimentos_tiss_motivo_encerramento_check
    check (
      tiss_motivo_encerramento is null
      or tiss_motivo_encerramento in ('11','12','14','15','16','18','31','41','42','43','51')
    ),
  add constraint clinica_atendimentos_tiss_cobertura_especial_check
    check (
      tiss_cobertura_especial is null
      or tiss_cobertura_especial in ('01','02','03')
    ),
  add constraint clinica_atendimentos_tiss_regime_atendimento_check
    check (
      tiss_regime_atendimento is null
      or tiss_regime_atendimento in ('01','02','04','05')
    ),
  add constraint clinica_atendimentos_tiss_saude_ocupacional_check
    check (
      tiss_saude_ocupacional is null
      or tiss_saude_ocupacional in ('01','02','03','04','05','06')
    );

comment on column public.clinica_atendimentos.tiss_tipo_atendimento is
  'Tabela TISS 50 - Tipo de atendimento. O produto Clínica aceita somente modalidades não hospitalares previstas no fluxo ambulatorial.';
comment on column public.clinica_atendimentos.tiss_indicador_acidente is
  'Tabela TISS 36 - Indicador de acidente: 0 trabalho, 1 trânsito, 2 outros, 9 não acidente.';
comment on column public.clinica_atendimentos.tiss_tipo_consulta is
  'Tabela TISS 52 - Tipo de consulta: 1 primeira, 2 retorno, 3 pré-natal, 4 por encaminhamento.';
comment on column public.clinica_atendimentos.tiss_motivo_encerramento is
  'Tabela TISS 39 - Motivo de encerramento. Códigos exclusivamente hospitalares não são aceitos no MedSync Clínica.';
comment on column public.clinica_atendimentos.tiss_cobertura_especial is
  'Tabela TISS 75 - Cobertura especial.';
comment on column public.clinica_atendimentos.tiss_regime_atendimento is
  'Tabela TISS 76 - Regime de atendimento. Internação (03) não é aceita no produto Clínica.';
comment on column public.clinica_atendimentos.tiss_saude_ocupacional is
  'Tabela TISS 77 - Saúde ocupacional.';
comment on column public.clinica_atendimentos.atendimento_rn is
  'Indicador TISS de atendimento a recém-nascido no episódio ambulatorial.';
