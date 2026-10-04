-- Encaixe clínico: usa os campos já existentes em clinica_agenda.
-- O fluxo continua validando paciente, unidade, beneficiário, profissional e disponibilidade/escala.
-- A única regra flexibilizada é o conflito de agenda do profissional.

create or replace function public.clinica_criar_agendamento_encaixe(
  p_tenant_id uuid,
  p_unidade_id uuid,
  p_paciente_id uuid,
  p_beneficiario_id uuid,
  p_profissional_id uuid,
  p_convenio_id uuid,
  p_inicio timestamptz,
  p_fim timestamptz,
  p_tipo text,
  p_observacao text,
  p_motivo_encaixe text
)
returns public.clinica_agenda
language plpgsql
security definer
set search_path = public, pg_catalog
as $$
declare
  v_row public.clinica_agenda%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'USUARIO_NAO_AUTENTICADO' using errcode='42501';
  end if;

  if not exists (
    select 1 from public.profiles p
    where p.id=(select auth.uid())
      and p.tenant_id=p_tenant_id
      and coalesce(p.status,'ativo')='ativo'
  ) then
    raise exception 'USUARIO_SEM_ACESSO_A_ORGANIZACAO' using errcode='42501';
  end if;

  if p_profissional_id is null then
    raise exception 'PROFISSIONAL_ENCAIXE_OBRIGATORIO' using errcode='22023';
  end if;

  if nullif(btrim(coalesce(p_motivo_encaixe,'')),'') is null then
    raise exception 'MOTIVO_ENCAIXE_OBRIGATORIO' using errcode='22023';
  end if;

  if not exists (
    select 1 from public.clinica_profissionais p
    where p.id=p_profissional_id
      and p.tenant_id=p_tenant_id
      and p.ativo=true
  ) then
    raise exception 'PROFISSIONAL_NAO_LOCALIZADO_OU_INATIVO' using errcode='22023';
  end if;

  perform private.clinica_validar_disponibilidade_profissional(
    p_tenant_id,
    p_unidade_id,
    p_profissional_id,
    p_inicio,
    coalesce(p_fim, p_inicio + interval '30 minutes')
  );

  -- Cria sem profissional para reutilizar todas as demais validações e
  -- manter bloqueio de conflito do paciente; depois vincula o profissional
  -- como encaixe, sem executar a regra de conflito da agenda profissional.
  v_row := public.clinica_criar_agendamento(
    p_tenant_id,
    p_unidade_id,
    p_paciente_id,
    p_beneficiario_id,
    null,
    p_convenio_id,
    p_inicio,
    p_fim,
    p_tipo,
    p_observacao
  );

  update public.clinica_agenda a
     set profissional_id = p_profissional_id,
         encaixe = true,
         motivo_encaixe = nullif(btrim(p_motivo_encaixe),''),
         updated_at = now()
   where a.id=v_row.id
     and a.tenant_id=p_tenant_id
  returning a.* into v_row;

  return v_row;
end
$$;

revoke all on function public.clinica_criar_agendamento_encaixe(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,text
) from public, anon;
grant execute on function public.clinica_criar_agendamento_encaixe(
  uuid,uuid,uuid,uuid,uuid,uuid,timestamptz,timestamptz,text,text,text
) to authenticated;
