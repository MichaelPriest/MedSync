-- Validação antiglosa dos dados TISS obrigatórios do atendimento ambulatorial.

create or replace function public.clinica_pendencias_dados_tiss_atendimento(
  p_tenant_id uuid,
  p_atendimento_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public, pg_catalog
as $tiss$
declare
  v_atendimento public.clinica_atendimentos%rowtype;
  v_pendencias jsonb := '[]'::jsonb;
begin
  select *
    into v_atendimento
    from public.clinica_atendimentos
   where tenant_id = p_tenant_id
     and id = p_atendimento_id;

  if not found then
    raise exception 'ATENDIMENTO_NAO_LOCALIZADO';
  end if;

  if nullif(btrim(coalesce(v_atendimento.tiss_tipo_atendimento, '')), '') is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','TISS_TIPO_ATENDIMENTO_AUSENTE',
      'grupo','Dados do Atendimento',
      'mensagem','Informe o Tipo de Atendimento TISS.'
    ));
  end if;

  if nullif(btrim(coalesce(v_atendimento.tiss_indicador_acidente, '')), '') is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','TISS_INDICADOR_ACIDENTE_AUSENTE',
      'grupo','Dados do Atendimento',
      'mensagem','Informe a Indicação de Acidente TISS.'
    ));
  end if;

  if nullif(btrim(coalesce(v_atendimento.tiss_tipo_consulta, '')), '') is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','TISS_TIPO_CONSULTA_AUSENTE',
      'grupo','Dados do Atendimento',
      'mensagem','Informe o Tipo de Consulta TISS.'
    ));
  end if;

  if nullif(btrim(coalesce(v_atendimento.tiss_regime_atendimento, '')), '') is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','TISS_REGIME_ATENDIMENTO_AUSENTE',
      'grupo','Dados do Atendimento',
      'mensagem','Informe o Regime de Atendimento TISS.'
    ));
  end if;

  return v_pendencias;
end
$tiss$;

revoke all on function public.clinica_pendencias_dados_tiss_atendimento(uuid, uuid)
  from public, anon;
grant execute on function public.clinica_pendencias_dados_tiss_atendimento(uuid, uuid)
  to authenticated;

create or replace function public.clinica_guardar_dados_tiss_guia()
returns trigger
language plpgsql
security invoker
set search_path = public, pg_catalog
as $guard$
declare
  v_pendencias jsonb;
begin
  if new.status <> 'pronta_envio'
     or new.status is not distinct from old.status then
    return new;
  end if;

  v_pendencias := public.clinica_pendencias_dados_tiss_atendimento(
    new.tenant_id,
    new.atendimento_id
  );

  if jsonb_array_length(v_pendencias) > 0 then
    raise exception 'GUIA_COM_DADOS_TISS_ATENDIMENTO_INCOMPLETOS'
      using
        errcode='23514',
        detail=v_pendencias::text,
        hint='Complete os Dados do Atendimento TISS antes de liberar a guia.';
  end if;

  return new;
end
$guard$;

drop trigger if exists clinica_guias_guardar_dados_tiss
  on public.clinica_guias_tiss;

create trigger clinica_guias_guardar_dados_tiss
before update of status on public.clinica_guias_tiss
for each row
execute function public.clinica_guardar_dados_tiss_guia();

revoke all on function public.clinica_guardar_dados_tiss_guia()
  from public, anon, authenticated;

comment on function public.clinica_pendencias_dados_tiss_atendimento(uuid, uuid) is
  'Lista pendências obrigatórias de Dados do Atendimento TISS para o fluxo ambulatorial.';
comment on function public.clinica_guardar_dados_tiss_guia() is
  'Trigger interno antiglosa que impede pronta_envio quando faltam Dados do Atendimento TISS.';
