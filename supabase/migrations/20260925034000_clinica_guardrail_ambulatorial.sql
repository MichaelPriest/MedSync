-- Guardrail estrutural: MedSync Clinica e exclusivamente ambulatorial.
-- Impede que chamadas diretas/API criem episodios ou guias de internacao.

alter table public.clinica_atendimentos
  drop constraint if exists clinica_atendimentos_tipo_guia_tiss_check;

do $$
begin
  if not exists (
    select 1
      from pg_constraint
     where conname = 'clinica_atendimentos_tipo_ambulatorial_check'
       and conrelid = 'public.clinica_atendimentos'::regclass
  ) then
    alter table public.clinica_atendimentos
      add constraint clinica_atendimentos_tipo_ambulatorial_check
      check (tipo_atendimento = 'ambulatorial');
  end if;

  if not exists (
    select 1
      from pg_constraint
     where conname = 'clinica_atendimentos_tipo_guia_ambulatorial_check'
       and conrelid = 'public.clinica_atendimentos'::regclass
  ) then
    alter table public.clinica_atendimentos
      add constraint clinica_atendimentos_tipo_guia_ambulatorial_check
      check (tipo_guia_tiss in ('CONSULTA', 'SP_SADT', 'HONORARIO_INDIVIDUAL'));
  end if;

  if not exists (
    select 1
      from pg_constraint
     where conname = 'clinica_guias_tipo_ambulatorial_check'
       and conrelid = 'public.clinica_guias_tiss'::regclass
  ) then
    alter table public.clinica_guias_tiss
      add constraint clinica_guias_tipo_ambulatorial_check
      check (tipo_guia in ('CONSULTA', 'SP_SADT', 'HONORARIO_INDIVIDUAL'));
  end if;
end
$$;

comment on constraint clinica_atendimentos_tipo_ambulatorial_check
  on public.clinica_atendimentos is
  'MedSync Clinica nao implementa internacao. Todo episodio deste produto e ambulatorial.';

comment on constraint clinica_atendimentos_tipo_guia_ambulatorial_check
  on public.clinica_atendimentos is
  'Tipos de guia permitidos no produto Clinica: consulta, SP/SADT e honorario individual quando aplicavel ao ambulatorio.';
