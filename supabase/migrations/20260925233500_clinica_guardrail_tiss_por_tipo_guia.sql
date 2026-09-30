-- Alinha o guardrail de Dados do Atendimento TISS aos campos realmente
-- obrigatórios por tipo de guia no fluxo ambulatorial.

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

  if v_atendimento.tipo_guia_tiss = 'SP_SADT'
     and nullif(btrim(coalesce(v_atendimento.tiss_tipo_atendimento, '')), '') is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','TISS_TIPO_ATENDIMENTO_AUSENTE',
      'grupo','Dados do Atendimento',
      'mensagem','Informe o Tipo de Atendimento TISS.'
    ));
  end if;

  if v_atendimento.tipo_guia_tiss in ('CONSULTA','SP_SADT')
     and nullif(btrim(coalesce(v_atendimento.tiss_indicador_acidente, '')), '') is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','TISS_INDICADOR_ACIDENTE_AUSENTE',
      'grupo','Dados do Atendimento',
      'mensagem','Informe a Indicação de Acidente TISS.'
    ));
  end if;

  if v_atendimento.tipo_guia_tiss = 'CONSULTA'
     and nullif(btrim(coalesce(v_atendimento.tiss_tipo_consulta, '')), '') is null then
    v_pendencias := v_pendencias || jsonb_build_array(jsonb_build_object(
      'codigo','TISS_TIPO_CONSULTA_AUSENTE',
      'grupo','Dados do Atendimento',
      'mensagem','Informe o Tipo de Consulta TISS.'
    ));
  end if;

  if v_atendimento.tipo_guia_tiss in ('CONSULTA','SP_SADT')
     and nullif(btrim(coalesce(v_atendimento.tiss_regime_atendimento, '')), '') is null then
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

comment on function public.clinica_pendencias_dados_tiss_atendimento(uuid, uuid) is
  'Lista pendências obrigatórias dos Dados do Atendimento TISS conforme o tipo de guia ambulatorial.';
