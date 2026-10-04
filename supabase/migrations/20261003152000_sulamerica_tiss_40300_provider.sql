-- SulAmérica - TISS Faturamento 4.03.00
-- Fonte: documentação técnica fornecida pelo prestador em 03/10/2026.
-- Escopo documentado: envio de lote e solicitação de status de protocolo.
-- Credenciais: loginPrestador/senhaPrestador no cabeçalho TISS.
-- A configuração nasce inativa até o usuário informar credenciais/código do prestador.

alter table public.convenios_integracao
  drop constraint if exists convenios_integracao_provider_check;

alter table public.convenios_integracao
  add constraint convenios_integracao_provider_check
  check (upper(integration_provider) in ('DIRECT', 'ORIZON', 'SULAMERICA'));

insert into public.convenios_integracao (
  convenio_id,
  url_base,
  url_lote_guias,
  url_status_protocolo,
  integration_provider,
  integration_environment,
  versao_padrao,
  versoes_aceitas,
  auth_type,
  basic_auth_mode,
  ativo,
  sincronizacao_automatica,
  tipos_demonstrativos,
  timeout_segundos,
  updated_at
)
select
  c.id,
  'https://faturamento-tiss-develop.executivoslab.com.br/tissws/',
  'https://faturamento-tiss-develop.executivoslab.com.br/tissws/tissLoteGuiasV4_03_00',
  'https://faturamento-tiss-develop.executivoslab.com.br/tissws/tissSolicitacaoStatusProtocoloV4_03_00',
  'SULAMERICA',
  'HOMOLOG',
  '4.03.00',
  array['4.03.00']::text[],
  'BASIC',
  'TISS_HEADER',
  false,
  false,
  array[]::text[],
  60,
  now()
from public.convenios c
where regexp_replace(coalesce(c.registro_ans, c.codigo_ans, ''), '\D', '', 'g') = '416428'
  and lower(unaccent(coalesce(c.nome, ''))) like '%sul%america%'
on conflict (convenio_id) do update
set integration_provider = 'SULAMERICA',
    integration_environment = case
      when upper(coalesce(public.convenios_integracao.integration_environment, '')) in ('HOMOLOG','PRODUCTION')
        then public.convenios_integracao.integration_environment
      else 'HOMOLOG'
    end,
    versao_padrao = '4.03.00',
    versoes_aceitas = array['4.03.00']::text[],
    auth_type = 'BASIC',
    basic_auth_mode = 'TISS_HEADER',
    sincronizacao_automatica = false,
    tipos_demonstrativos = array[]::text[],
    url_base = case
      when upper(coalesce(public.convenios_integracao.integration_environment, 'HOMOLOG')) = 'PRODUCTION'
        then 'https://faturamento-tiss.paas.sulamerica.com.br/tissws/'
      else 'https://faturamento-tiss-develop.executivoslab.com.br/tissws/'
    end,
    url_lote_guias = case
      when upper(coalesce(public.convenios_integracao.integration_environment, 'HOMOLOG')) = 'PRODUCTION'
        then 'https://faturamento-tiss.paas.sulamerica.com.br/tissws/tissLoteGuiasV4_03_00'
      else 'https://faturamento-tiss-develop.executivoslab.com.br/tissws/tissLoteGuiasV4_03_00'
    end,
    url_status_protocolo = case
      when upper(coalesce(public.convenios_integracao.integration_environment, 'HOMOLOG')) = 'PRODUCTION'
        then 'https://faturamento-tiss.paas.sulamerica.com.br/tissws/tissSolicitacaoStatusProtocoloV4_03_00'
      else 'https://faturamento-tiss-develop.executivoslab.com.br/tissws/tissSolicitacaoStatusProtocoloV4_03_00'
    end,
    updated_at = now();

insert into public.clinica_convenio_configuracoes (
  tenant_id,
  convenio_id,
  tiss_modo_envio,
  tiss_importar_retorno_xml,
  tiss_exigir_validacao_xml,
  lote_max_guias,
  observacoes_operacionais,
  metadata
)
select
  c.tenant_id,
  c.id,
  'webservice',
  true,
  true,
  100,
  'SulAmérica: faturamento via WebService TISS 4.03.00. Lote máximo de 100 guias. Status do protocolo integrado à Conciliação.',
  jsonb_build_object(
    'provider_tiss', 'SULAMERICA',
    'operacoes_documentadas', jsonb_build_array('LOTE_GUIAS','STATUS_PROTOCOLO'),
    'documentacao', 'SulAmérica - TISS - Faturamento 4.03.00'
  )
from public.convenios c
where regexp_replace(coalesce(c.registro_ans, c.codigo_ans, ''), '\D', '', 'g') = '416428'
  and lower(unaccent(coalesce(c.nome, ''))) like '%sul%america%'
on conflict (tenant_id, convenio_id) do update
set tiss_modo_envio = 'webservice',
    tiss_exigir_validacao_xml = true,
    lote_max_guias = least(coalesce(public.clinica_convenio_configuracoes.lote_max_guias, 100), 100),
    metadata = coalesce(public.clinica_convenio_configuracoes.metadata, '{}'::jsonb)
      || jsonb_build_object(
        'provider_tiss', 'SULAMERICA',
        'operacoes_documentadas', jsonb_build_array('LOTE_GUIAS','STATUS_PROTOCOLO'),
        'documentacao', 'SulAmérica - TISS - Faturamento 4.03.00'
      ),
    updated_at = now();
