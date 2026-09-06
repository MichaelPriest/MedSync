begin;

-- Alice usa webservice próprio. Mantém DIRECT e inativa até receber endpoints/credenciais próprios.
update public.convenios_integracao ci
set integration_provider = 'DIRECT',
    integration_environment = 'PRODUCTION',
    ativo = false,
    sincronizacao_automatica = false,
    url_base = '',
    url_lote_guias = null,
    url_status_protocolo = null,
    url_status_autorizacao = null,
    url_verifica_elegibilidade = null,
    url_recurso_glosa = null,
    url_solicitacao_demonstrativo = null,
    url_status_recurso_glosa = null,
    url_cancelamento = null,
    url_comprovante = null,
    url_documentos = null,
    url_solicitacao_procedimento = null,
    url_comunicacao_beneficiario = null,
    url_lote_anexo = null,
    ultima_sincronizacao_em = null,
    ultima_sincronizacao_status = null,
    ultima_sincronizacao_detalhes = jsonb_build_object('configuracao','aguardando webservice próprio'),
    updated_at = now()
from public.convenios c
where c.id = ci.convenio_id and c.registro_ans = '421928';

-- Mediservice usa Orizon, mas fica inativa enquanto faltam endpoints/credenciais.
insert into public.convenios_integracao (
  convenio_id, url_base, integration_provider, integration_environment,
  versao_padrao, auth_type, basic_auth_mode, ativo, sincronizacao_automatica,
  intervalo_sincronizacao_minutos, tipos_demonstrativos,
  ultima_sincronizacao_detalhes, updated_at
)
select c.id, '', 'ORIZON', 'PRODUCTION', null, 'BASIC', 'HTTP_BASIC', false, false,
       60, array['ANALISE_CONTA','PAGAMENTO','RETORNO_RECURSO_GLOSA']::text[],
       jsonb_build_object('configuracao','aguardando endpoints e credenciais Orizon'), now()
from public.convenios c
where c.registro_ans = '333689'
on conflict (convenio_id) do update
set integration_provider = 'ORIZON', ativo = false, sincronizacao_automatica = false, updated_at = now();

-- Omint / Orizon: produção com credenciais e endpoint de demonstrativo já cadastrados.
update public.convenios_integracao ci
set ativo = true, sincronizacao_automatica = true, intervalo_sincronizacao_minutos = 60,
    tipos_demonstrativos = array['ANALISE_CONTA','PAGAMENTO','RETORNO_RECURSO_GLOSA']::text[],
    tipo_demonstrativo_pagamento_auto = '1', ultima_sincronizacao_em = null,
    ultima_sincronizacao_status = null, updated_at = now()
from public.convenios c
where c.id = ci.convenio_id and c.registro_ans = '359661'
  and ci.integration_provider = 'ORIZON' and ci.integration_environment = 'PRODUCTION'
  and nullif(trim(coalesce(ci.login,'')),'') is not null
  and nullif(trim(coalesce(ci.senha,'')),'') is not null
  and nullif(trim(coalesce(ci.url_solicitacao_demonstrativo,'')),'') is not null;

-- Unimed: status de recurso ainda não está configurado; ativa somente análise + pagamento.
update public.convenios_integracao ci
set ativo = true, sincronizacao_automatica = true, intervalo_sincronizacao_minutos = 60,
    tipos_demonstrativos = array['ANALISE_CONTA','PAGAMENTO']::text[],
    tipo_demonstrativo_pagamento_auto = '1', ultima_sincronizacao_em = null,
    ultima_sincronizacao_status = null, updated_at = now()
from public.convenios c
where c.id = ci.convenio_id and c.registro_ans = '000701'
  and ci.integration_provider = 'DIRECT' and ci.integration_environment = 'PRODUCTION'
  and nullif(trim(coalesce(ci.login,'')),'') is not null
  and nullif(trim(coalesce(ci.senha,'')),'') is not null
  and nullif(trim(coalesce(ci.url_solicitacao_demonstrativo,'')),'') is not null;

-- Porto Seguro: ativa somente a identidade que já possui credenciais completas.
update public.convenios_integracao ci
set ativo = true, sincronizacao_automatica = true, intervalo_sincronizacao_minutos = 60,
    tipos_demonstrativos = array['ANALISE_CONTA','PAGAMENTO','RETORNO_RECURSO_GLOSA']::text[],
    tipo_demonstrativo_pagamento_auto = '1', ultima_sincronizacao_em = null,
    ultima_sincronizacao_status = null, updated_at = now()
from public.convenios c
where c.id = ci.convenio_id and c.registro_ans = '000582'
  and ci.integration_provider = 'DIRECT' and ci.integration_environment = 'PRODUCTION'
  and nullif(trim(coalesce(ci.login,'')),'') is not null
  and nullif(trim(coalesce(ci.senha,'')),'') is not null
  and nullif(trim(coalesce(ci.url_solicitacao_demonstrativo,'')),'') is not null;

-- Mantém desligados os convênios incompletos ou apenas em homologação.
update public.convenios_integracao ci
set sincronizacao_automatica = false, updated_at = now()
from public.convenios c
where c.id = ci.convenio_id
  and c.registro_ans in ('005711','421715','312126','417491','333689','421928');

commit;
