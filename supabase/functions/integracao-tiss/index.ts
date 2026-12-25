import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'
import {
  assertAllowedOrigin,
  corsHeadersForRequest,
  errorResponse,
  HttpError,
  jsonResponse,
  requireActiveProfile,
  requireRole,
} from '../_shared/auth.ts'
import {
  assertTissVersion,
  configuredProviderCodes,
  providerIdentityXml,
  providerContractXml,
  detectTissVersion,
  extractXmlTag,
  sha256Hex,
  resolveProviderCodeByScope,
  TISS_DEFAULT_VERSION,
  TISS_SUPPORTED_VERSIONS,
  withProviderCode,
} from '../_shared/tiss.ts'
import { endpointFor, fetchTiss, assertHttpsOrRelative } from '../_shared/tissTransport.ts'
import { isSulAmericaProvider } from '../_shared/tissProviders/sulamerica.ts'
import { isCarePlusProvider } from '../_shared/tissProviders/careplus.ts'
import {
  requestDemonstrative,
  requestEligibility,
  requestStatusAuthorization,
  requestStatusProtocol,
  requestStatusResource,
} from '../_shared/tissRequests.ts'
import { persistIncomingXml } from '../_shared/tissQueue.ts'
import {
  loadDefaultIntegrationConfig,
  loadEffectiveIntegrationConfig,
  requireIntegrationUnitForConvenio,
  resolveSharedIntegrationCredentials,
} from '../_shared/tissCredentials.ts'
import { buildResourceGlosaRequest } from '../_shared/tissResourceRequest.ts'
import { loadResourceGlosaInput } from '../_shared/tissResourceData.ts'
import { publicTissSchemaCatalog, schemaDefinitionForVersion } from '../_shared/tissSchemaRegistry.ts'
import { assertTissPayloadBeforeTransport } from '../_shared/tissSchemaValidation.ts'
import { publicTissWebserviceCatalog, TISS_PACKAGED_XSD_VERSIONS } from '../_shared/tissCapabilities.ts'
import { tissServiceMetadata } from '../_shared/tissWebserviceCatalog.mjs'
import { avaliarLoteMonitoramento, avaliarReciboMonitoramento, avaliarConfiguracaoMonitoramento, resultadoDiagnosticoMonitoramento } from '../_shared/tissClinicalProtocolMonitor.mjs'
import { simulateClinicalWebservice } from '../_shared/tissClinicalServicePreview.ts'
import { parseClinicalAuthorization, parseClinicalEligibility, parseClinicalProtocol, parseClinicalLotReceipt, assertClinicalLotRequest, parseClinicalCancellationReceipt, parseClinicalDocumentReceipt } from '../_shared/tissClinicalResponse.ts'
import { priorAuthEndpoint, validatePriorAuthItems, validatePriorAuthResponse } from '../_shared/tissClinicalPriorAuthorization.mjs'
import { approvedClinicalStatusEndpoint } from '../_shared/tissClinicalAuthorizationMonitor.ts'
import { requestClinicalCancellation, requestClinicalDocument, requestClinicalAuthorizationSadt } from '../_shared/tissClinicalServiceRequests.ts'
import { clinicalAttachmentMatchesGuide, privateClinicalAttachmentPath, detectTissDocumentFormat, encodeTissDocumentBase64, TISS_DOCUMENT_MAX_BYTES } from '../_shared/tissClinicalDocuments.mjs'
import { buildClinicalLotTissXml } from '../_shared/tissClinicalLotRequest.ts'
import { isOrizonProvider } from '../_shared/tissProviders/orizon.ts'

const ADMIN_ROLES = ['admin_grupo']
const ALLOWED_AUTH_TYPES = ['BASIC', 'API_KEY', 'NONE', 'CERTIFICATE', 'OAUTH2']
const ALLOWED_BASIC_AUTH_MODES = ['HTTP_BASIC', 'TISS_HEADER', 'BOTH']
const ALLOWED_INTEGRATION_PROVIDERS = ['DIRECT', 'ORIZON', 'SULAMERICA', 'CAREPLUS']
const ALLOWED_INTEGRATION_ENVIRONMENTS = ['HOMOLOG', 'PRODUCTION']
const ALLOWED_DEMO_TYPES = ['ANALISE_CONTA', 'PAGAMENTO', 'PAGAMENTO_ODONTOLOGICO', 'RETORNO_RECURSO_GLOSA']
const nowIso = () => new Date().toISOString()
const trim = (value: unknown) => String(value ?? '').trim()
const digits = (value: unknown) => String(value || '').replace(/\D/g, '')

const persistClinicalLotXmlVersion = async ({
  admin, tenantId, userId, lote, xml, versaoTiss, origem, validacaoXsd = false,
}: {
  admin: any; tenantId: string; userId: string; lote: any; xml: string;
  versaoTiss: string; origem: 'geracao' | 'registro_manual'; validacaoXsd?: boolean;
}) => {
  const hash = await sha256Hex(xml)
  const { data: existing, error: existingError } = await admin
    .from('clinica_lote_xml_versoes')
    .select('id,numero_versao,nome_arquivo,storage_path,hash_sha256,tamanho_bytes,versao_tiss,origem,validacao_xsd,created_at')
    .eq('tenant_id', tenantId).eq('lote_id', lote.id).eq('hash_sha256', hash).maybeSingle()
  if (existingError) throw existingError
  if (existing) return existing

  const { data: lastVersion, error: versionError } = await admin
    .from('clinica_lote_xml_versoes')
    .select('numero_versao')
    .eq('tenant_id', tenantId).eq('lote_id', lote.id)
    .order('numero_versao', { ascending: false }).limit(1).maybeSingle()
  if (versionError) throw versionError

  const numeroVersao = Number(lastVersion?.numero_versao || 0) + 1
  const safeLot = String(lote.numero_lote || lote.id).replace(/[^a-zA-Z0-9_-]/g, '_')
  const nomeArquivo = 'TISS_' + safeLot + '_v' + versaoTiss + '_rev' + numeroVersao + '.xml'
  const storagePath = tenantId + '/tiss-clinica-lotes/' + lote.id + '/' + hash + '.xml'
  const bytes = new TextEncoder().encode(xml).byteLength
  const { error: uploadError } = await admin.storage.from('anexos').upload(
    storagePath, new Blob([xml], { type: 'application/xml;charset=utf-8' }),
    { contentType: 'application/xml', upsert: false, cacheControl: '3600' },
  )
  if (uploadError) throw uploadError

  const { data: saved, error: insertError } = await admin
    .from('clinica_lote_xml_versoes')
    .insert({
      tenant_id: tenantId, lote_id: lote.id, numero_versao: numeroVersao,
      nome_arquivo: nomeArquivo, storage_path: storagePath, hash_sha256: hash,
      tamanho_bytes: bytes, versao_tiss: versaoTiss, origem,
      validacao_xsd: validacaoXsd === true, created_by: userId || null,
    })
    .select('id,numero_versao,nome_arquivo,storage_path,hash_sha256,tamanho_bytes,versao_tiss,origem,validacao_xsd,created_at')
    .single()
  if (insertError) {
    await admin.storage.from('anexos').remove([storagePath])
    throw insertError
  }
  return saved
}


const assertXmlTissCompatibility = (xml: string, config: any) => {
  const detected = detectTissVersion(xml)
  if (!detected) {
    throw new HttpError(400, 'Não foi possível identificar a versão TISS no XML. O cabeçalho deve informar o elemento Padrao.')
  }

  const version = assertTissVersion(detected)
  const accepted = Array.isArray(config?.versoes_aceitas)
    ? config.versoes_aceitas.map((item: unknown) => assertTissVersion(item))
    : []

  if (accepted.length && !accepted.includes(version)) {
    throw new HttpError(400, `A operadora/unidade não está configurada para aceitar TISS ${version}.`)
  }

  const schema = schemaDefinitionForVersion(version)
  if (!schema) {
    throw new HttpError(400, `Não existe mapeamento de schema para o pacote TISS ${version}.`)
  }

  return { version, schema }
}

async function loadConvenio(admin: any, tenantId: string, convenioId: string) {
  if (!convenioId) throw new HttpError(400, 'Convênio não informado.')
  const { data, error } = await admin
    .from('convenios')
    .select('id, tenant_id, nome, codigo_ans, registro_ans, cnpj')
    .eq('id', convenioId)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Convênio não encontrado nesta organização.')
  return data
}

const extractXmlValues = (xml: string, tag: string) => {
  const pattern = new RegExp(`<(?:[A-Za-z0-9_.-]+:)?${tag}\\b[^>]*>([\\s\\S]*?)<\\/(?:[A-Za-z0-9_.-]+:)?${tag}>`, 'gi')
  return [...String(xml || '').matchAll(pattern)]
    .map((match) => trim(match[1]).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim())
    .filter(Boolean)
}

async function resolveManualReturnConvenioId(admin: any, tenantId: string, xml: string, requestedConvenioId = '', conciliacaoId = '') {
  let resolved = trim(requestedConvenioId)
  const linkedConciliationId = trim(conciliacaoId)
  if (linkedConciliationId) {
    const { data, error } = await admin.from('conciliacoes')
      .select('id, convenio_id').eq('id', linkedConciliationId).eq('tenant_id', tenantId).maybeSingle()
    if (error) throw error
    if (!data?.convenio_id) throw new HttpError(404, 'Conciliação selecionada não encontrada nesta organização.')
    if (resolved && resolved !== String(data.convenio_id)) throw new HttpError(409, 'O convênio informado não corresponde à conciliação selecionada.')
    resolved = String(data.convenio_id)
  }

  const protocols = [...new Set([
    ...extractXmlValues(xml, 'numeroProtocolo'),
    ...extractXmlValues(xml, 'numeroProtocoloPrestador'),
    ...extractXmlValues(xml, 'nrProtocoloRecursoGlosa'),
  ])]
  if (!resolved && protocols.length) {
    const { data, error } = await admin.from('conciliacoes')
      .select('convenio_id').eq('tenant_id', tenantId).in('protocolo', protocols).limit(1000)
    if (error) throw error
    const ids = [...new Set((data || []).map((row: any) => String(row.convenio_id || '')).filter(Boolean))]
    if (ids.length > 1) throw new HttpError(409, 'O XML contém protocolos vinculados a mais de um convênio. Separe o arquivo por operadora antes de importar.')
    if (ids.length === 1) resolved = ids[0]
  }

  if (!resolved) {
    const registroAns = digits(extractXmlTag(xml, 'registroANS'))
    if (registroAns) {
      const { data, error } = await admin.from('convenios')
        .select('id').eq('tenant_id', tenantId)
        .or(`registro_ans.eq.${registroAns},codigo_ans.eq.${registroAns}`)
        .limit(5)
      if (error) throw error
      const ids = [...new Set((data || []).map((row: any) => String(row.id || '')).filter(Boolean))]
      if (ids.length > 1) throw new HttpError(409, 'O registro ANS do XML corresponde a mais de um convênio. Selecione o convênio antes de importar.')
      if (ids.length === 1) resolved = ids[0]
    }
  }

  if (!resolved) throw new HttpError(422, 'Não foi possível identificar o convênio do XML. Informe o convênio ou vincule o protocolo a uma conciliação existente.')
  await loadConvenio(admin, tenantId, resolved)
  return resolved
}

async function loadConfig(admin: any, tenantId: string, convenioId: string, unidadeId = '') {
  await loadConvenio(admin, tenantId, convenioId)
  return loadEffectiveIntegrationConfig({ admin, tenantId, convenioId, unidadeId })
}

async function loadOperationalConfig(admin: any, tenantId: string, convenioId: string, unidadeId: string, operation: string) {
  const normalizedUnitId = trim(unidadeId)
  if (normalizedUnitId) return loadConfig(admin, tenantId, convenioId, normalizedUnitId)

  await loadConvenio(admin, tenantId, convenioId)
  const { count, error } = await admin
    .from('convenios_integracao_unidades')
    .select('id', { count: 'exact', head: true })
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
  if (error) throw error
  if (Number(count || 0) > 0) {
    throw new HttpError(400, `${operation}: informe a unidade para selecionar as credenciais corretas do WebService.`)
  }
  return loadConfig(admin, tenantId, convenioId)
}

const assertConfigActive = (config: any) => {
  if (config?.ativo === false) {
    throw new HttpError(409, config?._unidade_nome
      ? `Integração TISS está desativada para a unidade ${config._unidade_nome}.`
      : 'Integração TISS está desativada para este convênio.')
  }
  return config
}

async function applyClinicalTissVersion(admin: any, tenantId: string, convenioId: string, config: any, input: any) {
  const isClinical = trim(input?.contexto).toLowerCase() === 'clinica'
    || Boolean(trim(input?.clinica_guia_id))
    || Boolean(trim(input?.clinica_beneficiario_id))
    || Boolean(trim(input?.clinica_lote_id))

  if (!isClinical) return config

  const referenceDate = trim(input?.data_referencia_tiss) || new Date().toISOString().slice(0, 10)
  const { data, error } = await admin.rpc('clinica_resolver_versao_tiss', {
    p_tenant_id: tenantId,
    p_convenio_id: convenioId,
    p_data: referenceDate,
  })
  if (error) throw error

  const version = assertTissVersion(data?.versao_tiss)
  const accepted = Array.isArray(config?.versoes_aceitas)
    ? config.versoes_aceitas.map((item: unknown) => assertTissVersion(item))
    : []

  if (accepted.length && !accepted.includes(version)) {
    throw new HttpError(
      409,
      `O convênio está com TISS ${version} vigente, mas a configuração técnica do WebService não declara essa versão como aceita.`,
    )
  }

  return {
    ...config,
    versao_padrao: version,
    _clinica_tiss_vigencia_id: data?.id || null,
    _clinica_tiss_vigencia_inicio: data?.vigencia_inicio || null,
    _clinica_tiss_vigencia_fim: data?.vigencia_fim || null,
  }
}

const sanitizeConfig = (config: any) => ({
  id: config.id,
  convenio_id: config.convenio_id,
  unidade_id: config._requested_unidade_id || null,
  unidade_nome: config._unidade_nome || null,
  config_scope: config._config_scope || 'DEFAULT',
  configuracao_especifica: config._config_scope === 'UNIT',
  herdada_do_padrao: Boolean(config._inherited_from_default),
  integration_provider: String(config.integration_provider || 'DIRECT').toUpperCase(),
  integration_environment: config.integration_environment || null,
  url_base: config.url_base || '',
  url_lote_guias: (isSulAmericaProvider(config) || isCarePlusProvider(config)) ? endpointFor(config, 'lote_guias') : (config.url_lote_guias || ''),
  url_status_protocolo: (isSulAmericaProvider(config) || isCarePlusProvider(config)) ? endpointFor(config, 'status_protocolo') : (config.url_status_protocolo || ''),
  url_lote_anexo: config.url_lote_anexo || '',
  url_cancelamento: config.url_cancelamento || '',
  url_status_autorizacao: config.url_status_autorizacao || '',
  url_verifica_elegibilidade: config.url_verifica_elegibilidade || '',
  url_recurso_glosa: config.url_recurso_glosa || '',
  url_solicitacao_demonstrativo: config.url_solicitacao_demonstrativo || '',
  url_status_recurso_glosa: config.url_status_recurso_glosa || '',
  auth_type: config.auth_type || 'NONE',
  basic_auth_mode: config.basic_auth_mode || 'HTTP_BASIC',
  login: config.login || '',
  login_configurado: Boolean(config.login),
  credencial_compartilhada_configurada: Boolean(config.credential_source_integration_id),
  senha: '',
  api_key: '',
  api_key_header: config.api_key_header || 'X-API-Key',
  senha_configurada: Boolean(config.senha),
  api_key_configurada: Boolean(config.api_key),
  certificado_base64: '',
  certificado_senha: '',
  certificado_configurado: Boolean(config.certificado_base64),
  oauth_token_url: config.oauth_token_url || '',
  oauth_client_id: config.oauth_client_id || '',
  oauth_client_secret: '',
  oauth_client_secret_configurado: Boolean(config.oauth_client_secret),
  oauth_scope: config.oauth_scope || '',
  oauth_audience: config.oauth_audience || '',
  oauth_client_auth_method: config.oauth_client_auth_method || 'BASIC',
  cnpj_prestador: config.cnpj_prestador || '',
  nome_prestador: config.nome_prestador || '',
  codigo_prestador_operadora: config.codigo_prestador_operadora || '',
  codigo_prestador_corpo: config.codigo_prestador_corpo || '',
  prestador_codigos: configuredProviderCodes(config),
  versao_padrao: config.versao_padrao || TISS_DEFAULT_VERSION,
  versoes_aceitas: config.versoes_aceitas || TISS_SUPPORTED_VERSIONS,
  timeout_segundos: Number(config.timeout_segundos || 60),
  ativo: config.ativo !== false,
  sincronizacao_automatica: Boolean(config.sincronizacao_automatica),
  intervalo_sincronizacao_minutos: Number(config.intervalo_sincronizacao_minutos || 60),
  tipos_demonstrativos: config.tipos_demonstrativos || ALLOWED_DEMO_TYPES,
  tipo_demonstrativo_pagamento_auto: config.tipo_demonstrativo_pagamento_auto || '',
  ultima_sincronizacao_em: config.ultima_sincronizacao_em || null,
  ultima_sincronizacao_status: config.ultima_sincronizacao_status || null,
  ultima_sincronizacao_detalhes: config.ultima_sincronizacao_detalhes || null,
})

const sanitizeProviderCodes = (value: unknown) => {
  if (!Array.isArray(value)) return null
  if (value.length > 20) throw new HttpError(400, 'Cadastre no máximo 20 códigos de prestador por convênio.')
  return configuredProviderCodes({ prestador_codigos: value }).map((item) => ({
    codigo: trim(item.codigo).slice(0, 40),
    escopo: trim(item.escopo).slice(0, 40).toUpperCase(),
    descricao: trim(item.descricao).slice(0, 120),
    ativo: true,
  }))
}

async function scopedStoredConfig(admin: any, tenantId: string, convenioId: string, unidadeId: string) {
  if (trim(unidadeId)) {
    const { data, error } = await admin
      .from('convenios_integracao_unidades')
      .select('*')
      .eq('tenant_id', tenantId)
      .eq('convenio_id', convenioId)
      .eq('unidade_id', trim(unidadeId))
      .maybeSingle()
    if (error) throw error
    return data || null
  }
  return loadDefaultIntegrationConfig(admin, convenioId)
}

async function saveConfig(admin: any, tenantId: string, convenioId: string, unidadeId: string, input: any) {
  await loadConvenio(admin, tenantId, convenioId)
  const normalizedUnitId = trim(unidadeId)
  if (normalizedUnitId) await requireIntegrationUnitForConvenio(admin, tenantId, convenioId, normalizedUnitId)

  const existingBeforeValidation = await scopedStoredConfig(admin, tenantId, convenioId, normalizedUnitId)
  const defaultBeforeValidation = normalizedUnitId ? await loadDefaultIntegrationConfig(admin, convenioId) : existingBeforeValidation
  const provider = String(
    normalizedUnitId
      ? (defaultBeforeValidation?.integration_provider || 'DIRECT')
      : (input?.integration_provider || existingBeforeValidation?.integration_provider || 'DIRECT')
  ).toUpperCase()
  const environment = String(
    normalizedUnitId
      ? (defaultBeforeValidation?.integration_environment || 'PRODUCTION')
      : (input?.integration_environment || existingBeforeValidation?.integration_environment || 'PRODUCTION')
  ).toUpperCase()
  if (!ALLOWED_INTEGRATION_PROVIDERS.includes(provider)) throw new HttpError(400, 'Provider de integração inválido.')
  if (!ALLOWED_INTEGRATION_ENVIRONMENTS.includes(environment)) throw new HttpError(400, 'Ambiente de integração inválido.')

  const version = assertTissVersion(input?.versao_padrao || existingBeforeValidation?.versao_padrao || TISS_DEFAULT_VERSION)
  if (provider === 'SULAMERICA' && version !== '4.03.00') {
    throw new HttpError(400, 'A documentação SulAmérica fornecida é específica para TISS 4.03.00.')
  }
  if (provider === 'CAREPLUS' && (version !== '4.03.00' || environment !== 'PRODUCTION')) {
    throw new HttpError(400, 'Os endpoints Care Plus fornecidos são da versão TISS 4.03.00 e somente de produção.')
  }

  const requestedAuthType = String(input?.auth_type || existingBeforeValidation?.auth_type || 'NONE').toUpperCase()
  const authType = ['SULAMERICA','CAREPLUS'].includes(provider) ? 'BASIC' : requestedAuthType
  if (!ALLOWED_AUTH_TYPES.includes(authType)) throw new HttpError(400, 'Tipo de autenticação inválido.')

  const requestedBasicAuthMode = String(input?.basic_auth_mode || existingBeforeValidation?.basic_auth_mode || 'HTTP_BASIC').toUpperCase()
  const basicAuthMode = ['SULAMERICA','CAREPLUS'].includes(provider) ? 'TISS_HEADER' : requestedBasicAuthMode
  if (!ALLOWED_BASIC_AUTH_MODES.includes(basicAuthMode)) throw new HttpError(400, 'Modo de autenticação Basic inválido.')

  const accepted = ['SULAMERICA','CAREPLUS'].includes(provider)
    ? ['4.03.00']
    : (Array.isArray(input?.versoes_aceitas) ? input.versoes_aceitas.map(assertTissVersion) : [...TISS_SUPPORTED_VERSIONS])
  const demoTypes = provider === 'SULAMERICA'
    ? []
    : (Array.isArray(input?.tipos_demonstrativos)
      ? input.tipos_demonstrativos.filter((item: unknown) => ALLOWED_DEMO_TYPES.includes(String(item)))
      : [...ALLOWED_DEMO_TYPES])
  if (provider !== 'SULAMERICA' && !demoTypes.length) throw new HttpError(400, 'Selecione ao menos um tipo de demonstrativo.')
  const paymentType = provider === 'SULAMERICA' ? '' : trim(input?.tipo_demonstrativo_pagamento_auto)
  if (paymentType && !['1', '3'].includes(paymentType)) {
    throw new HttpError(400, 'Tipo automático de demonstrativo inválido. Use 1 (pagamento) ou 3 (pagamento odontológico), conforme Tabela 53 ANS.')
  }
  if (
    provider !== 'SULAMERICA' &&
    Boolean(input?.sincronizacao_automatica) &&
    (demoTypes.includes('PAGAMENTO') || demoTypes.includes('PAGAMENTO_ODONTOLOGICO')) &&
    !paymentType
  ) {
    throw new HttpError(400, 'Para sincronização automática de pagamento, informe o tipo de demonstrativo aceito pela operadora.')
  }

  const defaultConfig = await loadDefaultIntegrationConfig(admin, convenioId)
  if (normalizedUnitId && !defaultConfig) {
    throw new HttpError(409, 'Configure primeiro o padrão da operadora antes de criar credenciais específicas por unidade.')
  }
  const existing = await scopedStoredConfig(admin, tenantId, convenioId, normalizedUnitId)
  const secretFallback = normalizedUnitId
    ? await loadConfig(admin, tenantId, convenioId, normalizedUnitId)
    : (existing ? await resolveSharedIntegrationCredentials(admin, existing) : null)
  const providerCodes = sanitizeProviderCodes(input?.prestador_codigos)

  const payload: Record<string, unknown> = {
    url_base: assertHttpsOrRelative(input?.url_base, 'URL base'),
    url_lote_guias: assertHttpsOrRelative(input?.url_lote_guias, 'Endpoint de lote de guias'),
    ...(normalizedUnitId ? {} : {
      url_lote_anexo: assertHttpsOrRelative(input?.url_lote_anexo || existing?.url_lote_anexo, 'Endpoint lote de anexos'),
      url_cancelamento: assertHttpsOrRelative(input?.url_cancelamento || existing?.url_cancelamento, 'Endpoint cancelamento de guia'),
    }),
    url_status_protocolo: assertHttpsOrRelative(input?.url_status_protocolo, 'Endpoint de status de protocolo'),
    url_status_autorizacao: assertHttpsOrRelative(input?.url_status_autorizacao, 'Endpoint de status de autorização'),
    url_verifica_elegibilidade: assertHttpsOrRelative(input?.url_verifica_elegibilidade, 'Endpoint de elegibilidade'),
    url_recurso_glosa: assertHttpsOrRelative(input?.url_recurso_glosa, 'Endpoint de recurso de glosa'),
    url_solicitacao_demonstrativo: assertHttpsOrRelative(input?.url_solicitacao_demonstrativo, 'Endpoint de demonstrativo de retorno'),
    url_status_recurso_glosa: assertHttpsOrRelative(input?.url_status_recurso_glosa, 'Endpoint de status do recurso'),
    auth_type: authType,
    basic_auth_mode: basicAuthMode,
    api_key_header: trim(input?.api_key_header) || 'X-API-Key',
    oauth_token_url: assertHttpsOrRelative(input?.oauth_token_url, 'Token endpoint OAuth2'),
    oauth_client_id: trim(input?.oauth_client_id),
    oauth_scope: trim(input?.oauth_scope),
    oauth_audience: trim(input?.oauth_audience),
    oauth_client_auth_method: String(input?.oauth_client_auth_method || 'BASIC').toUpperCase() === 'POST' ? 'POST' : 'BASIC',
    cnpj_prestador: digits(input?.cnpj_prestador),
    nome_prestador: trim(input?.nome_prestador),
    codigo_prestador_operadora: providerCodes && providerCodes.length > 1 ? null : trim(input?.codigo_prestador_operadora),
    codigo_prestador_corpo: Object.prototype.hasOwnProperty.call(input || {}, 'codigo_prestador_corpo')
      ? trim(input?.codigo_prestador_corpo)
      : trim(existing?.codigo_prestador_corpo),
    versao_padrao: version,
    versoes_aceitas: [...new Set(accepted)],
    timeout_segundos: Math.min(180, Math.max(5, Number(input?.timeout_segundos || 60))),
    ativo: input?.ativo !== false,
    sincronizacao_automatica: ['SULAMERICA','CAREPLUS'].includes(provider) ? false : Boolean(input?.sincronizacao_automatica),
    intervalo_sincronizacao_minutos: Math.min(1440, Math.max(15, Number(input?.intervalo_sincronizacao_minutos || 60))),
    tipos_demonstrativos: demoTypes,
    tipo_demonstrativo_pagamento_auto: paymentType,
    ...(normalizedUnitId ? {} : {
      integration_provider: provider,
      integration_environment: environment,
    }),
    updated_at: nowIso(),
  }
  if (providerCodes) payload.prestador_codigos = providerCodes
  if (trim(input?.login)) payload.login = trim(input.login)
  if (input?.senha) payload.senha = String(input.senha)
  if (input?.api_key) payload.api_key = String(input.api_key)
  if (input?.certificado_base64) payload.certificado_base64 = String(input.certificado_base64).replace(/^data:[^,]+,/, '').replace(/\s+/g, '')
  if (input?.certificado_senha) payload.certificado_senha = String(input.certificado_senha)
  if (input?.oauth_client_secret) payload.oauth_client_secret = String(input.oauth_client_secret)

  if (authType === 'BASIC' && payload.ativo === true && (!(trim(input?.login) || trim(secretFallback?.login)) || (!input?.senha && !secretFallback?.senha))) throw new HttpError(400, 'Para ativar o WebService, informe login e senha de integração.')
  if (authType === 'API_KEY' && (!input?.api_key && !secretFallback?.api_key)) throw new HttpError(400, 'Informe a API Key.')
  if (authType === 'CERTIFICATE' && (!input?.certificado_base64 && !secretFallback?.certificado_base64)) throw new HttpError(400, 'Informe o certificado digital PFX/P12 ou PEM.')
  if (authType === 'OAUTH2') {
    if (!payload.oauth_token_url || !payload.oauth_client_id || (!input?.oauth_client_secret && !secretFallback?.oauth_client_secret)) {
      throw new HttpError(400, 'Informe token endpoint, Client ID e Client Secret OAuth2.')
    }
  }

  if (normalizedUnitId) {
    const unitPayload = {
      ...payload,
      tenant_id: tenantId,
      convenio_integracao_id: defaultConfig.id,
      convenio_id: convenioId,
      unidade_id: normalizedUnitId,
    }
    const query = existing
      ? admin.from('convenios_integracao_unidades').update(unitPayload).eq('id', existing.id).eq('tenant_id', tenantId)
      : admin.from('convenios_integracao_unidades').insert(unitPayload)
    const { error } = await query.select('id').single()
    if (error) throw error
  } else {
    const defaultPayload = { ...payload, convenio_id: convenioId }
    const query = existing
      ? admin.from('convenios_integracao').update(defaultPayload).eq('id', existing.id)
      : admin.from('convenios_integracao').insert(defaultPayload)
    const { error } = await query.select('id').single()
    if (error) throw error
  }

  return sanitizeConfig(await loadConfig(admin, tenantId, convenioId, normalizedUnitId))
}

async function removeUnitConfig(admin: any, tenantId: string, convenioId: string, unidadeId: string) {
  const normalizedUnitId = trim(unidadeId)
  if (!normalizedUnitId) throw new HttpError(400, 'Informe a unidade cuja configuração específica deve ser removida.')
  await loadConvenio(admin, tenantId, convenioId)
  await requireIntegrationUnitForConvenio(admin, tenantId, convenioId, normalizedUnitId)
  const { error } = await admin
    .from('convenios_integracao_unidades')
    .delete()
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('unidade_id', normalizedUnitId)
  if (error) throw error
  return sanitizeConfig(await loadConfig(admin, tenantId, convenioId, normalizedUnitId))
}

async function requireConciliacao(admin: any, tenantId: string, conciliacaoId: string, convenioId: string) {
  if (!conciliacaoId) throw new HttpError(400, 'Conciliação não informada.')
  const { data, error } = await admin.from('conciliacoes')
    .select('id, tenant_id, convenio_id, unidade_id, numero_lote, protocolo, status, metadata, codigo_prestador_operadora')
    .eq('id', conciliacaoId).eq('tenant_id', tenantId).eq('convenio_id', convenioId).maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Conciliação não encontrada para este convênio/tenant.')
  if (!data.unidade_id) throw new HttpError(409, 'Conciliação sem unidade vinculada; não é seguro selecionar credenciais WebService.')
  return data
}

async function resolveGuide(admin: any, tenantId: string, convenioId: string, number: string, unidadeId = '', clinicalGuideId = '') {
  if (trim(clinicalGuideId)) {
    const { data: clinicalGuide, error: clinicalGuideError } = await admin
      .from('clinica_guias_tiss')
      .select('id,unidade_id,numero_guia_prestador,numero_guia_operadora,beneficiario_id,paciente_id,created_at,campos_tiss')
      .eq('id', trim(clinicalGuideId))
      .eq('tenant_id', tenantId)
      .eq('convenio_id', convenioId)
      .maybeSingle()
    if (clinicalGuideError) throw clinicalGuideError
    if (!clinicalGuide) throw new HttpError(404, 'Guia clínica não encontrada para este convênio/tenant.')
    if (unidadeId && trim(clinicalGuide.unidade_id) !== trim(unidadeId)) throw new HttpError(409, 'Unidade incompatível com a guia clínica.')
    if (number && trim(clinicalGuide.numero_guia_prestador) !== trim(number)) {
      throw new HttpError(409, 'O número informado não corresponde à guia clínica selecionada.')
    }

    const [{ data: beneficiary, error: beneficiaryError }, { data: patient, error: patientError }] = await Promise.all([
      clinicalGuide.beneficiario_id
        ? admin.from('clinica_beneficiarios').select('numero_carteira,atendimento_rn').eq('id', clinicalGuide.beneficiario_id).eq('tenant_id', tenantId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
      clinicalGuide.paciente_id
        ? admin.from('clinica_pacientes').select('nome').eq('id', clinicalGuide.paciente_id).eq('tenant_id', tenantId).maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ])
    if (beneficiaryError) throw beneficiaryError
    if (patientError) throw patientError

    return {
      ...clinicalGuide,
      numero_carteira: beneficiary?.numero_carteira || '',
      atendimento_rn: beneficiary?.atendimento_rn ? 'S' : 'N',
      nome_beneficiario: patient?.nome || '',
      _origem_guia: 'clinica',
    }
  }

  let query = admin.from('guias_tiss')
    .select('id, conciliacao_id, unidade_id, numero_guia_prestador, numero_guia_operadora, numero_carteira, atendimento_rn, nome_beneficiario, data_inicio_fat, created_at, codigo_prestador_operadora')
    .eq('tenant_id', tenantId).eq('convenio_id', convenioId).eq('numero_guia_prestador', number)
    .order('created_at', { ascending: false })
  if (trim(unidadeId)) query = query.eq('unidade_id', trim(unidadeId))
  const { data, error } = await query.limit(3)
  if (error) throw error
  const rows = data || []
  if (!rows.length) return null
  const units = [...new Set(rows.map((item: any) => trim(item.unidade_id)).filter(Boolean))]
  if (!trim(unidadeId) && units.length > 1) {
    throw new HttpError(409, 'Há guias com este número em mais de uma unidade. Informe a unidade antes de consultar a autorização.')
  }
  return rows[0]
}

const configForInput = (config: any, input: any) => {
  const explicit = trim(input?.codigo_prestador_operadora)
  if (explicit) return withProviderCode(config, explicit)
  const scope = trim(input?.escopo_prestador)
  if (scope) return withProviderCode(config, resolveProviderCodeByScope(config, scope))
  return config
}

async function configForConciliacao(admin: any, tenantId: string, convenioId: string, conciliacao: any, input: any) {
  const requestedUnitId = trim(input?.unidade_id)
  const conciliationUnitId = trim(conciliacao?.unidade_id)
  if (requestedUnitId && conciliationUnitId && requestedUnitId !== conciliationUnitId) {
    throw new HttpError(409, 'A unidade informada não corresponde à unidade da conciliação.')
  }
  const config = assertConfigActive(await loadConfig(admin, tenantId, convenioId, conciliationUnitId || requestedUnitId))
  if (trim(input?.codigo_prestador_operadora) || trim(input?.escopo_prestador)) return configForInput(config, input)
  const code = trim(conciliacao?.codigo_prestador_operadora)
  return code ? withProviderCode(config, code) : config
}

async function configForProtocol(admin: any, tenantId: string, convenioId: string, protocol: string, input: any) {
  const requestedUnitId = trim(input?.unidade_id)
  let query = admin.from('conciliacoes')
    .select('unidade_id, codigo_prestador_operadora, updated_at')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('protocolo', protocol)
    .order('updated_at', { ascending: false })
  if (requestedUnitId) query = query.eq('unidade_id', requestedUnitId)
  const { data, error } = await query.limit(5)
  if (error) throw error
  const rows = data || []
  const units = [...new Set(rows.map((row: any) => trim(row.unidade_id)).filter(Boolean))]
  if (!requestedUnitId && units.length > 1) {
    throw new HttpError(409, 'Este protocolo está vinculado a mais de uma unidade. Informe a unidade antes da consulta.')
  }
  const row = rows[0] || null
  const protocolUnitId = trim(row?.unidade_id)
  const config = assertConfigActive(await loadOperationalConfig(
    admin,
    tenantId,
    convenioId,
    protocolUnitId || requestedUnitId,
    'Consulta de protocolo',
  ))
  if (trim(input?.codigo_prestador_operadora) || trim(input?.escopo_prestador)) return configForInput(config, input)
  const code = trim(row?.codigo_prestador_operadora)
  return code ? withProviderCode(config, code) : config
}

const configUnitId = (config: any) => trim(config?._requested_unidade_id || config?._effective_unidade_id)
const unitMetadata = (config: any) => ({
  unidade_id: configUnitId(config) || null,
  integracao_escopo: config?._config_scope || 'DEFAULT',
  integracao_herdada_padrao: Boolean(config?._inherited_from_default),
})

async function logIntegration(admin: any, tenantId: string, convenioId: string, type: string, endpoint: string, status: number, success: boolean, requestBytes: number, errorMessage = '', unidadeId = '') {
  const { error } = await admin.from('integracao_logs').insert({
    convenio_id: convenioId, tipo: type, endpoint,
    request_body: JSON.stringify({ bytes: requestBytes, tenant_id: tenantId, unidade_id: trim(unidadeId) || null }), response_body: '',
    status_code: status, success, error_message: errorMessage || null, created_at: nowIso(),
  })
  if (error) console.warn('Falha ao gravar log sanitizado:', error.message)
}

const requireSoapSuccessOrFault = (response: Response, text: string) => {
  const htmlBlock = /Unauthorized Request Blocked|Unauthorized Activity Detected|<html\b|<body\b/i.test(text)
  if (htmlBlock) {
    throw new HttpError(
      502,
      `A operadora respondeu HTTP ${response.status} com uma página HTML de bloqueio de segurança, não com SOAP/TISS. Verifique liberação de origem/IP junto à operadora.`,
    )
  }

  const isSoap = /<[^>]*(Envelope|Fault|mensagemTISS|demonstrativo|situacao|protocolo|elegibilidade|autorizacao)[^>]*>/i.test(text)
  if (!isSoap) {
    throw new HttpError(502, `Operadora respondeu HTTP ${response.status} sem mensagem SOAP/TISS reconhecível.`)
  }
  return true
}

async function updateResourceProtocol(admin: any, tenantId: string, conciliacaoId: string, protocol: string, resourceIds: string[] = []) {
  if (!protocol || !resourceIds.length) return
  const date = new Date().toISOString().slice(0, 10)
  const { error } = await admin.from('recursos').update({
    numero_protocolo: protocol, data_envio: date, data_protocolo: date, status: 'protocolado', updated_at: nowIso(),
  }).eq('tenant_id', tenantId).eq('conciliacao_id', conciliacaoId).in('id', resourceIds)
  if (error) throw error
}

async function reprocessMessage(admin: any, profile: any, userId: string, convenioId: string, messageId: string) {
  requireRole(profile, ADMIN_ROLES)
  if (!messageId) throw new HttpError(400, 'Mensagem TISS não informada.')
  const { data: message, error: messageError } = await admin.from('tiss_mensagens_recebidas')
    .select('id, status_processamento, metadata').eq('id', messageId).eq('tenant_id', profile.tenant_id).eq('convenio_id', convenioId).maybeSingle()
  if (messageError) throw messageError
  if (!message) throw new HttpError(404, 'Mensagem TISS não encontrada nesta organização.')
  if (message.status_processamento === 'processando') throw new HttpError(409, 'A mensagem já está sendo processada.')
  const { data, error } = await admin.from('tiss_mensagens_recebidas').update({
    status_processamento: 'pendente', erro_processamento: null, processado_em: null, updated_at: nowIso(),
    metadata: { ...(message.metadata || {}), reprocessamento_solicitado_em: nowIso(), reprocessamento_solicitado_por: userId },
  }).eq('id', messageId).eq('tenant_id', profile.tenant_id).select('id, status_processamento, tentativas, updated_at').single()
  if (error) throw error
  return data
}

async function ignoreMessage(admin: any, profile: any, userId: string, convenioId: string, messageId: string) {
  requireRole(profile, ADMIN_ROLES)
  if (!messageId) throw new HttpError(400, 'Mensagem TISS não informada.')
  const { data: message, error: messageError } = await admin.from('tiss_mensagens_recebidas')
    .select('id, status_processamento, metadata').eq('id', messageId).eq('tenant_id', profile.tenant_id).eq('convenio_id', convenioId).maybeSingle()
  if (messageError) throw messageError
  if (!message) throw new HttpError(404, 'Mensagem TISS não encontrada nesta organização.')
  if (message.status_processamento === 'processado') throw new HttpError(409, 'Mensagem já processada não pode ser ignorada.')
  if (message.status_processamento === 'processando') throw new HttpError(409, 'Aguarde o processamento em andamento antes de ignorar.')
  const { data, error } = await admin.from('tiss_mensagens_recebidas').update({
    status_processamento: 'ignorado', updated_at: nowIso(),
    metadata: { ...(message.metadata || {}), ignorado_em: nowIso(), ignorado_por: userId },
  }).eq('id', messageId).eq('tenant_id', profile.tenant_id).select('id, status_processamento, tentativas, updated_at').single()
  if (error) throw error
  return data
}

async function loadClinicTransmissionConfig(admin: any, tenantId: string, convenioId: string) {
  const { data, error } = await admin
    .from('clinica_convenio_configuracoes')
    .select('tiss_modo_envio,tiss_importar_retorno_xml,tiss_exigir_validacao_xml,portal_tiss_url')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .maybeSingle()
  if (error) throw error
  return {
    tiss_modo_envio: data?.tiss_modo_envio || 'webservice',
    tiss_importar_retorno_xml: data?.tiss_importar_retorno_xml !== false,
    tiss_exigir_validacao_xml: data?.tiss_exigir_validacao_xml !== false,
    portal_tiss_url: data?.portal_tiss_url || '',
  }
}

async function requireClinicalLot(admin: any, tenantId: string, convenioId: string, loteId: string) {
  if (!loteId) throw new HttpError(400, 'Lote clínico não informado.')
  const { data, error } = await admin
    .from('clinica_lotes_tiss')
    .select('id,tenant_id,unidade_id,convenio_id,numero_lote,versao_tiss,status,protocolo,xml_enviado,xml_gerado_em,competencia,resposta_tiss,metadata,updated_at')
    .eq('id', loteId)
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Lote TISS da Clínica não encontrado.')
  return data
}

async function loadClinicalLotGenerationData(admin: any, tenantId: string, lote: any) {
  const { data: links, error: linksError } = await admin
    .from('clinica_lote_guias')
    .select('guia_id')
    .eq('tenant_id', tenantId)
    .eq('lote_id', lote.id)
    .order('created_at')
  if (linksError) throw linksError

  const guideIds = [...new Set((links || []).map((item: any) => trim(item?.guia_id)).filter(Boolean))]
  if (!guideIds.length) throw new HttpError(409, 'O lote TISS não possui guias vinculadas.')
  if (guideIds.length > 100) throw new HttpError(409, 'O lote TISS possui mais de 100 guias e precisa ser dividido.')

  const { data: guides, error: guidesError } = await admin
    .from('clinica_guias_tiss')
    .select('*')
    .eq('tenant_id', tenantId)
    .in('id', guideIds)
  if (guidesError) throw guidesError
  if ((guides || []).length !== guideIds.length) throw new HttpError(409, 'Uma ou mais guias do lote não foram encontradas.')

  const guideById = new Map((guides || []).map((item: any) => [String(item.id), item]))
  const orderedGuides = guideIds.map((id) => guideById.get(String(id))).filter(Boolean)
  const types = [...new Set(orderedGuides.map((guide: any) => trim(guide.tipo_guia)))]
  if (types.length !== 1) throw new HttpError(409, 'O lote TISS mistura tipos de guia. Crie um lote separado para cada tipo.')

  const uniqueIds = (items: any[], key: string) => [...new Set(items.map((item: any) => trim(item?.[key])).filter(Boolean))]
  const attendanceIds = uniqueIds(orderedGuides, 'atendimento_id')
  const beneficiaryIds = uniqueIds(orderedGuides, 'beneficiario_id')
  const professionalIds = uniqueIds(orderedGuides, 'profissional_id')
  const authorizationIds = uniqueIds(orderedGuides, 'autorizacao_id')
  const guideUnitIds = uniqueIds(orderedGuides, 'unidade_id')

  let effectiveUnitId = trim(lote.unidade_id)
  let providerCode = ''

  if (!effectiveUnitId && guideUnitIds.length === 1) {
    effectiveUnitId = guideUnitIds[0]
  }

  if (!effectiveUnitId) {
    const { data: mappings, error: mappingError } = await admin
      .from('convenios_unidades')
      .select('unidade_id,codigo_prestador')
      .eq('tenant_id', tenantId)
      .eq('convenio_id', lote.convenio_id)
    if (mappingError) throw mappingError

    const validMappings = (mappings || []).filter((item: any) => trim(item?.unidade_id))
    if (validMappings.length === 1) {
      effectiveUnitId = trim(validMappings[0].unidade_id)
      providerCode = trim(validMappings[0].codigo_prestador)
    } else if (validMappings.length > 1) {
      throw new HttpError(409, 'O lote não possui unidade definida e o convênio está vinculado a mais de uma unidade. Defina a unidade da conta antes de gerar o XML TISS.')
    }
  }

  if (effectiveUnitId && !providerCode) {
    const { data: mapping, error: mappingError } = await admin
      .from('convenios_unidades')
      .select('codigo_prestador')
      .eq('tenant_id', tenantId)
      .eq('convenio_id', lote.convenio_id)
      .eq('unidade_id', effectiveUnitId)
      .maybeSingle()
    if (mappingError) throw mappingError
    providerCode = trim(mapping?.codigo_prestador)
  }

  const [attResult, benResult, profResult, authResult, itemResult, unitResult] = await Promise.all([
    attendanceIds.length
      ? admin.from('clinica_atendimentos').select('*').eq('tenant_id', tenantId).in('id', attendanceIds)
      : Promise.resolve({ data: [], error: null }),
    beneficiaryIds.length
      ? admin.from('clinica_beneficiarios').select('*').eq('tenant_id', tenantId).in('id', beneficiaryIds)
      : Promise.resolve({ data: [], error: null }),
    professionalIds.length
      ? admin.from('clinica_profissionais').select('*').eq('tenant_id', tenantId).in('id', professionalIds)
      : Promise.resolve({ data: [], error: null }),
    authorizationIds.length
      ? admin.from('clinica_autorizacoes_tiss').select('*').eq('tenant_id', tenantId).in('id', authorizationIds)
      : Promise.resolve({ data: [], error: null }),
    admin.from('clinica_guia_itens').select('*').eq('tenant_id', tenantId).in('guia_id', guideIds).order('sequencia'),
    effectiveUnitId
      ? admin.from('unidades').select('id,tenant_id,nome,cnpj,cnes').eq('tenant_id', tenantId).eq('id', effectiveUnitId).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])

  for (const result of [attResult, benResult, profResult, authResult, itemResult, unitResult]) {
    if (result?.error) throw result.error
  }

  const attendanceById = new Map((attResult.data || []).map((item: any) => [String(item.id), item]))
  const beneficiaryById = new Map((benResult.data || []).map((item: any) => [String(item.id), item]))
  const professionalById = new Map((profResult.data || []).map((item: any) => [String(item.id), item]))
  const itemProfessionalIds = uniqueIds(itemResult.data || [], 'profissional_id')
    .filter((id: string) => !professionalById.has(id))
  if (itemProfessionalIds.length) {
    const { data: itemProfessionals, error: itemProfessionalError } = await admin
      .from('clinica_profissionais')
      .select('*')
      .eq('tenant_id', tenantId)
      .in('id', itemProfessionalIds)
    if (itemProfessionalError) throw itemProfessionalError
    for (const professional of itemProfessionals || []) {
      professionalById.set(String(professional.id), professional)
    }
  }
  // Carrega os supervisores vinculados aos estagiários sem substituir a identidade
  // do executor nos registros internos. A resolução regulatória acontece apenas no XML.
  const supervisorIds = uniqueIds([...professionalById.values()], 'supervisor_id')
    .filter((id: string) => !professionalById.has(id))
  if (supervisorIds.length) {
    const { data: supervisors, error: supervisorError } = await admin
      .from('clinica_profissionais')
      .select('*')
      .eq('tenant_id', tenantId)
      .in('id', supervisorIds)
    if (supervisorError) throw supervisorError
    for (const supervisor of supervisors || []) {
      professionalById.set(String(supervisor.id), supervisor)
    }
  }
  for (const professional of professionalById.values()) {
    if (professional.supervisor_id) {
      professional.supervisor = professionalById.get(String(professional.supervisor_id)) || null
    }
  }
  const authorizationById = new Map((authResult.data || []).map((item: any) => [String(item.id), item]))
  const itemsByGuide = new Map<string, any[]>()
  for (const item of itemResult.data || []) {
    const key = String(item.guia_id)
    const rows = itemsByGuide.get(key) || []
    rows.push({
      ...item,
      profissional_execucao: professionalById.get(String(item.profissional_id || '')) || null,
    })
    itemsByGuide.set(key, rows)
  }

  return {
    unit: unitResult.data || null,
    effectiveUnitId: effectiveUnitId || null,
    providerCode: providerCode || null,
    guides: orderedGuides.map((guide: any) => ({
      guide,
      attendance: attendanceById.get(String(guide.atendimento_id || '')) || null,
      beneficiary: beneficiaryById.get(String(guide.beneficiario_id || '')) || null,
      professional: professionalById.get(String(guide.profissional_id || '')) || null,
      authorization: authorizationById.get(String(guide.autorizacao_id || '')) || null,
      unit: unitResult.data || null,
      items: itemsByGuide.get(String(guide.id)) || [],
    })),
  }
}

async function resolveClinicalGenerationConfig(admin: any, tenantId: string, convenioId: string, lote: any, generationData: any, channel: any) {
  const unit = generationData?.unit || null
  const effectiveUnitId = trim(generationData?.effectiveUnitId)
  const providerCode = trim(generationData?.providerCode)
  const version = assertTissVersion(lote.versao_tiss)

  // O nome empresarial do contratado pertence ao cadastro do tenant, não à unidade.
  // A unidade continua sendo usada para CNPJ/CNES/local executante quando aplicável.
  const { data: tenant, error: tenantError } = await admin
    .from('tenants')
    .select('nome,configuracoes')
    .eq('id', tenantId)
    .maybeSingle()
  if (tenantError) throw tenantError
  const tenantSettings = tenant?.configuracoes && typeof tenant.configuracoes === 'object'
    ? tenant.configuracoes
    : {}
  const legalProviderName = trim(tenantSettings.razao_social || tenant?.nome)

  if (channel.tiss_modo_envio === 'webservice') {
    const loaded = assertConfigActive(await loadOperationalConfig(
      admin,
      tenantId,
      convenioId,
      effectiveUnitId,
      'Geração do lote clínico',
    ))
    const versioned = await applyClinicalTissVersion(admin, tenantId, convenioId, loaded, {
      contexto: 'clinica',
      clinica_lote_id: lote.id,
    })
    return {
      ...versioned,
      nome_prestador: legalProviderName || trim(versioned?.nome_prestador),
    }
  }

  const stored = await loadDefaultIntegrationConfig(admin, convenioId)
  const inherited = stored ? await resolveSharedIntegrationCredentials(admin, stored) : {}
  // XML de portal de operadora direta não leva credenciais de WebService.
  // Orizon/Fature exige manter BASIC (login + chave) ou CERTIFICATE também
  // na geração do arquivo TISS; zerar auth_type aqui causava a rejeição
  // antes de buildClinicalLotTissXml conseguir montar o cabeçalho.
  const orizon = isOrizonProvider({ ...stored, ...inherited })
  return {
    ...inherited,
    auth_type: orizon
      ? String(inherited?.auth_type || stored?.auth_type || 'BASIC').toUpperCase()
      : 'NONE',
    versao_padrao: version,
    versoes_aceitas: [version],
    cnpj_prestador: trim(inherited?.cnpj_prestador) || digits(unit?.cnpj),
    nome_prestador: legalProviderName || trim(inherited?.nome_prestador),
    _codigo_prestador_resolvido: trim(inherited?._codigo_prestador_resolvido) || providerCode,
  }
}

async function resolveClinicalLotConciliation(admin: any, tenantId: string, loteId: string) {
  const { data: lotGuides, error: lotGuidesError } = await admin
    .from('clinica_lote_guias')
    .select('guia_id')
    .eq('tenant_id', tenantId)
    .eq('lote_id', loteId)
  if (lotGuidesError) throw lotGuidesError

  const guideIds = [...new Set((lotGuides || []).map((item: any) => trim(item?.guia_id)).filter(Boolean))]
  if (!guideIds.length) return null

  const { data: clinicalGuides, error: clinicalGuidesError } = await admin
    .from('clinica_guias_tiss')
    .select('id,guia_conciliacao_id')
    .eq('tenant_id', tenantId)
    .in('id', guideIds)
  if (clinicalGuidesError) throw clinicalGuidesError

  const reconciliationGuideIds = [...new Set(
    (clinicalGuides || [])
      .map((item: any) => trim(item?.guia_conciliacao_id))
      .filter(Boolean),
  )]
  if (!reconciliationGuideIds.length) return null

  const { data: reconciliationGuides, error: reconciliationGuidesError } = await admin
    .from('guias_tiss')
    .select('id,conciliacao_id')
    .eq('tenant_id', tenantId)
    .in('id', reconciliationGuideIds)
  if (reconciliationGuidesError) throw reconciliationGuidesError

  const conciliationIds = [...new Set(
    (reconciliationGuides || [])
      .map((item: any) => trim(item?.conciliacao_id))
      .filter(Boolean),
  )]

  if (conciliationIds.length > 1) {
    throw new HttpError(409, 'As guias deste lote estão vinculadas a mais de uma conciliação. Importe o retorno pela conciliação correspondente para evitar vínculo ambíguo.')
  }
  return conciliationIds[0] || null
}

async function resolveClinicalCurrentVersion(admin: any, tenantId: string, convenioId: string) {
  const { data, error } = await admin.rpc('clinica_resolver_versao_tiss', {
    p_tenant_id: tenantId,
    p_convenio_id: convenioId,
    p_data: new Date().toISOString().slice(0, 10),
  })
  if (error) throw error
  return assertTissVersion(data?.versao_tiss)
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    try { assertAllowedOrigin(req); return new Response('ok', { headers: corsHeadersForRequest(req) }) }
    catch (error) { return errorResponse(error, req) }
  }
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Método não permitido.' }, 405, req)

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } })

  try {
    const { user, profile } = await requireActiveProfile(req, admin)
    const body = await req.json().catch(() => ({}))
    const action = trim(body?.acao)
    const convenioId = trim(body?.convenio_id)
    const unidadeId = trim(body?.unidade_id)

    if (action === 'registrar_retorno_tiss_manual') {
      const xml = String(body?.xml || body?.xml_content || '')
      if (!xml.trim()) throw new HttpError(400, 'O conteúdo XML não foi enviado.')
      if (new TextEncoder().encode(xml).byteLength > 25 * 1024 * 1024) throw new HttpError(413, 'O XML excede o limite de 25 MB.')
      const conciliacaoId = trim(body?.conciliacao_id)
      const resolvedConvenioId = await resolveManualReturnConvenioId(admin, profile.tenant_id, xml, convenioId, conciliacaoId)
      const convenioManual = await loadConvenio(admin, profile.tenant_id, resolvedConvenioId)
      const queued = await persistIncomingXml({
        admin,
        userId: user.id,
        tenantId: profile.tenant_id,
        convenioId: resolvedConvenioId,
        conciliacaoId: conciliacaoId || null,
        requestProtocol: '',
        expectedType: '',
        endpoint: 'upload_manual',
        httpStatus: 200,
        requestedVersion: detectTissVersion(xml),
        xml,
        origem: 'upload_manual',
        metadataExtra: {
          upload_manual: true,
          arquivo_nome: trim(body?.file_name) || null,
          codigo_prestador_operadora: extractXmlTag(xml, 'codigoPrestadorNaOperadora') || extractXmlTag(xml, 'codigoPrestador') || null,
          registro_ans_operadora: convenioManual.registro_ans || convenioManual.codigo_ans || null,
        },
      })
      if (queued.convenio_id && String(queued.convenio_id) !== resolvedConvenioId) {
        throw new HttpError(409, 'Este XML já está registrado para outro convênio nesta organização.')
      }
      if (conciliacaoId && queued.conciliacao_id && String(queued.conciliacao_id) !== conciliacaoId) {
        throw new HttpError(409, 'Este XML já está vinculado a outra conciliação. Confira o protocolo e o lote antes de reutilizá-lo.')
      }
      if (conciliacaoId && !queued.conciliacao_id) {
        const { error: linkError } = await admin.from('tiss_mensagens_recebidas')
          .update({ conciliacao_id: conciliacaoId, updated_at: new Date().toISOString() })
          .eq('id', queued.id).eq('tenant_id', profile.tenant_id)
        if (linkError) throw linkError
        const anexoId = trim(queued.metadata?.anexo_id)
        if (anexoId) {
          const { error: attachmentLinkError } = await admin.from('anexos')
            .update({ conciliacao_id: conciliacaoId })
            .eq('id', anexoId).eq('tenant_id', profile.tenant_id)
          if (attachmentLinkError) throw attachmentLinkError
        }
      }
      const { data: fullMessage, error: fullMessageError } = await admin.from('tiss_mensagens_recebidas')
        .select('id, convenio_id, conciliacao_id, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, status_processamento, storage_path, metadata')
        .eq('id', queued.id).eq('tenant_id', profile.tenant_id).single()
      if (fullMessageError) throw fullMessageError
      return jsonResponse({ success: true, data: fullMessage, duplicate: Boolean(queued.duplicate) }, 200, req)
    }

    if (action === 'capacidades') return jsonResponse({ success: true, data: { versoes: TISS_SUPPORTED_VERSIONS, schemas: publicTissSchemaCatalog(), webservices: publicTissWebserviceCatalog(TISS_SUPPORTED_VERSIONS), versoes_xsd_empacotadas: TISS_PACKAGED_XSD_VERSIONS, validacao_xsd_empacotada: true, compatibilidade_schema: true, oauth2: true, mtls: true, status_autorizacao: true, elegibilidade: true, recurso_glosa: true, pagamento_odontologico: true, sincronizacao_automatica: true, multiplos_codigos_prestador: true, credenciais_por_unidade: true } }, 200, req)
    // Strictly local validation: no credentials, endpoint lookup, transport or persistence.
    if (action === 'validar_xml_webservice_clinica') {
      const version = assertTissVersion(body?.versao_tiss)
      const service = trim(body?.servico)
      const metadata = tissServiceMetadata(version, service)
      if (!metadata) throw new HttpError(400, 'Serviço não catalogado para a versão TISS.')
      const xml = String(body?.xml_content || '')
      if (!xml.trim()) throw new HttpError(400, 'Informe o XML para validação.')
      if (new TextEncoder().encode(xml).byteLength > 25 * 1024 * 1024) throw new HttpError(413, 'O XML excede o limite de 25 MB.')
      if (/<!DOCTYPE|<!ENTITY/i.test(xml)) throw new HttpError(400, 'DTD e entidades XML não são permitidas.')
      const validation = assertTissPayloadBeforeTransport({ versao_padrao: version }, xml)
      const expectedRoot = body?.direcao === 'retorno' ? metadata.responseRoot : metadata.requestRoot
      if (String(validation.root || '').split(':').pop() !== expectedRoot) {
        throw new HttpError(400, `Raiz XML incompatível com o serviço: esperada ${expectedRoot}.`)
      }
      return jsonResponse({ success: true, data: { ...validation, servico: service, modo_teste: true, transmitido: false } }, 200, req)
    }
    if (action === 'simular_webservice_clinica') {
      const version = assertTissVersion(body?.versao_tiss)
      return jsonResponse({ success: true, data: simulateClinicalWebservice(version, trim(body?.servico)) }, 200, req)
    }

    const convenio = await loadConvenio(admin, profile.tenant_id, convenioId)
    const operatorAns = digits(convenio.registro_ans || convenio.codigo_ans)

    if (['listar_solicitacao_previa_tiss','configurar_solicitacao_previa_tiss','preparar_solicitacao_previa_tiss','enviar_solicitacao_previa_tiss','recuperar_solicitacao_previa_tiss','consultar_solicitacao_previa_tiss','configurar_monitoramento_previa_tiss'].includes(action)) {
      requireRole(profile,ADMIN_ROLES)
      const {data:prior,error:priorError}=await admin.from('clinica_autorizacoes_previas').select('*').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('id',trim(body?.previa_id)).maybeSingle()
      if(priorError)throw priorError
      if(!prior || !prior.unidade_id || (unidadeId && unidadeId!==prior.unidade_id))throw new HttpError(404,'Solicitação prévia fora do escopo.')
      const history=()=>admin.from('clinica_tiss_autorizacao_envios').select('id,ambiente,versao_tiss,numero_guia_prestador,codigo_prestador,estado,retorno,iniciado_em,confirmado_em,referencia,mensagem_id,monitoramento_ultima_tentativa,monitoramento_proxima_consulta,monitoramento_estado,monitoramento_falhas').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',prior.unidade_id).eq('solicitacao_id',prior.solicitacao_id)
      const finalize=async(op:any,text:string,origin:string,httpStatus:number,endpoint:string)=>{
        const previousState=op.estado||'resultado_incerto'
        if(!['resultado_incerto','solicitada'].includes(previousState))throw new HttpError(409,'Solicitação já possui retorno conclusivo; revisão manual necessária.')
        const receipt=validatePriorAuthResponse(parseClinicalAuthorization(text,op.versao_tiss,{guide:op.numero_guia_prestador,card:op.referencia.carteira,ans:op.referencia.ans}),op.referencia.itens)
        if(op.retorno?.numero_guia_operadora && receipt.numero_guia_operadora && op.retorno.numero_guia_operadora!==receipt.numero_guia_operadora)throw new HttpError(409,'Guia da operadora divergente do retorno anterior.')
        // A pending response cannot erase an already recorded operator guide.
        if(op.retorno?.numero_guia_operadora && !receipt.numero_guia_operadora)throw new HttpError(409,'Retorno sem a guia da operadora já registrada; necessário conferir.')
        const queued=await persistIncomingXml({admin,userId:user.id,tenantId:profile.tenant_id,convenioId,expectedType:'RETORNO_TECNICO_INFORMATIVO',endpoint,httpStatus,requestedVersion:op.versao_tiss,xml:text,origem:origin,metadataExtra:{contexto:'clinica',autorizacao_previa_envio_id:op.id,unidade_id:prior.unidade_id,ambiente:op.ambiente}})
        if(queued.convenio_id!==convenioId||queued.tipo_mensagem!=='RETORNO_TECNICO_INFORMATIVO'||queued.metadata?.autorizacao_previa_envio_id!==op.id)throw new HttpError(409,'Recibo arquivado com vínculo divergente.')
        if(op.mensagem_id===queued.id)return {id:op.id,estado:op.estado,retorno:op.retorno,alteracao_financeira:false,alteracao_saldo:false,repetido:true}
        // Compare both state and last archived receipt: concurrent pending updates cannot overwrite each other.
        const claim=admin.from('clinica_tiss_autorizacao_envios').update({estado:receipt.status,retorno:receipt,mensagem_id:queued.id,confirmado_em:nowIso()}).eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',prior.unidade_id).eq('ambiente',op.ambiente).eq('id',op.id).eq('estado',previousState)
        const {data:updated,error:saveError}=await (op.mensagem_id?claim.eq('mensagem_id',op.mensagem_id):claim.is('mensagem_id',null)).select('id').maybeSingle()
        if(saveError||!updated)throw new HttpError(409,'Retorno arquivado; confirmação local pendente.')
        return {id:op.id,estado:receipt.status,retorno:receipt,alteracao_financeira:false,alteracao_saldo:false}
      }
      if(action==='recuperar_solicitacao_previa_tiss'){
        const {data:op,error:opError}=await history().eq('id',trim(body?.envio_id)).maybeSingle()
        if(opError)throw opError
        if(!op||!['resultado_incerto','solicitada'].includes(op.estado)||body?.ambiente!==op.ambiente||body?.confirmar_recuperacao!==true)throw new HttpError(409,'Confirme o ambiente original de uma tentativa incerta ou solicitação pendente.')
        if(op.estado==='solicitada'&&body?.confirmar_retorno_posterior!==true)throw new HttpError(400,'Confirme que o retorno é posterior à última resposta arquivada.')
        const xml=trim(body?.xml_content)
        if(!xml)throw new HttpError(400,'Informe o XML original.')
        return jsonResponse({success:true,data:await finalize(op,xml,'upload_manual',200,'recuperacao_autorizacao_previa')},200,req)
      }
      if(action==='consultar_solicitacao_previa_tiss'){
        const {data:op,error:opError}=await history().eq('id',trim(body?.envio_id)).maybeSingle()
        if(opError)throw opError
        if(!op||!['resultado_incerto','solicitada'].includes(op.estado)||body?.ambiente!==op.ambiente||body?.confirmar_consulta!==true)throw new HttpError(409,'Confirme o ambiente original de uma solicitação pendente ou incerta.')
        const config=await applyClinicalTissVersion(admin,profile.tenant_id,convenioId,assertConfigActive(await loadOperationalConfig(admin,profile.tenant_id,convenioId,prior.unidade_id,'Consulta de solicitação prévia')),{contexto:'clinica'})
        if(String(config.integration_environment||'PRODUCTION').toUpperCase()!==op.ambiente||config.versao_padrao!==op.versao_tiss||!TISS_PACKAGED_XSD_VERSIONS.includes(op.versao_tiss))throw new HttpError(409,'Ambiente ou versão atual difere da tentativa original. Importe o XML da operadora.')
        if(operatorAns!==op.referencia.ans||!trim(op.codigo_prestador)||!trim(op.referencia.carteira)||!['S','N'].includes(op.referencia.atendimento_rn))throw new HttpError(409,'Referências históricas da solicitação incompatíveis.')
        const channel=await loadClinicTransmissionConfig(admin,profile.tenant_id,convenioId)
        if(channel.tiss_modo_envio!=='webservice')throw new HttpError(409,'Convênio configurado para portal/XML.')
        if(!configuredProviderCodes(config).some(c=>c.codigo===op.codigo_prestador)&&trim(config.codigo_prestador_operadora)!==op.codigo_prestador)throw new HttpError(409,'Código de prestador histórico não está mais configurado.')
        // No guessed endpoint: the operator-specific status service must be explicitly configured.
        const explicit=trim(config.url_status_autorizacao)
        if(!explicit)throw new HttpError(409,'Configure o endpoint oficial de status de autorização antes de consultar.')
        const scoped=withProviderCode(config,op.codigo_prestador)
        const configuredUrl=new URL(explicit,config.url_base.endsWith('/')?config.url_base:config.url_base+'/')
        const endpoint=priorAuthEndpoint(config.url_base,configuredUrl.pathname)
        if(configuredUrl.href!==endpoint||new URL(endpointFor(scoped,'status_autorizacao'),config.url_base.endsWith('/')?config.url_base:config.url_base+'/').href!==endpoint)throw new HttpError(409,'Endpoint de status incompatível com o domínio ou a regra da operadora.')
        const statusXml=requestStatusAuthorization(scoped,op.referencia.ans,{numero_guia_prestador:op.numero_guia_prestador,numero_carteira:op.referencia.carteira,atendimento_rn:op.referencia.atendimento_rn})
        const validation=assertTissPayloadBeforeTransport({versao_padrao:op.versao_tiss},statusXml)
        if(!validation.validated)throw new HttpError(422,'Consulta não validada no XSD histórico.')
        const response=await fetchTiss(endpoint,scoped,statusXml,{detectProviderFault:false,preventRedirect:true})
        const text=await response.text()
        if(!response.ok)throw new HttpError(502,'Falha HTTP na consulta; solicitação original preservada.')
        return jsonResponse({success:true,data:await finalize(op,text,'webservice',response.status,endpoint)},200,req)
      }
      if(action==='listar_solicitacao_previa_tiss'){
        const {data:rows,error:historyError}=await history().order('iniciado_em',{ascending:false})
        if(historyError)throw historyError
        // History remains readable even if the integration is unavailable.
        let settings:any=null,configError=''
        try{
          const config=await applyClinicalTissVersion(admin,profile.tenant_id,convenioId,assertConfigActive(await loadOperationalConfig(admin,profile.tenant_id,convenioId,prior.unidade_id,'Solicitação prévia')),{contexto:'clinica'})
          const environment=String(config.integration_environment||'PRODUCTION').toUpperCase()
          const {data:row,error}=await admin.from('clinica_tiss_autorizacao_endpoints').select('endpoint,habilitado,monitoramento_endpoint,monitoramento_intervalo_minutos').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',prior.unidade_id).eq('ambiente',environment).eq('versao_tiss',config.versao_padrao).maybeSingle()
          if(error)throw error
          settings={ambiente:environment,versao_tiss:config.versao_padrao,codigos:configuredProviderCodes(config),endpoint:row?.endpoint||'',habilitado:row?.habilitado===true,status_endpoint_configurado:Boolean(trim(config.url_status_autorizacao)),monitoramento_habilitado:Boolean(row?.monitoramento_endpoint&&row?.habilitado),monitoramento_intervalo_minutos:row?.monitoramento_intervalo_minutos||60}
        }catch{configError='Configuração técnica indisponível; histórico preservado.'}
        return jsonResponse({success:true,data:{historico:rows||[],config:settings,config_error:configError}},200,req)
      }
      const config=await applyClinicalTissVersion(admin,profile.tenant_id,convenioId,assertConfigActive(await loadOperationalConfig(admin,profile.tenant_id,convenioId,prior.unidade_id,'Solicitação prévia')),{contexto:'clinica'})
      const version=assertTissVersion(config.versao_padrao)
      const environment=String(config.integration_environment||'PRODUCTION').toUpperCase()
      if(!['HOMOLOG','PRODUCTION'].includes(environment)||!TISS_PACKAGED_XSD_VERSIONS.includes(version))throw new HttpError(409,'Ambiente ou versão TISS incompatível.')
      const channel=await loadClinicTransmissionConfig(admin,profile.tenant_id,convenioId)
      if(channel.tiss_modo_envio!=='webservice')throw new HttpError(409,'Convênio configurado para portal/XML.')
      const settings=()=>admin.from('clinica_tiss_autorizacao_endpoints').select('endpoint,habilitado').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',prior.unidade_id).eq('ambiente',environment).eq('versao_tiss',version)
      if(action==='configurar_monitoramento_previa_tiss'){
        if(body?.ambiente!==environment||typeof body?.habilitado!=='boolean'||body?.confirmar_monitoramento!==true)throw new HttpError(400,'Confirme o ambiente e a alteração do monitoramento.')
        const interval=Number(body?.intervalo_minutos)
        if(!Number.isInteger(interval)||interval<15||interval>1440)throw new HttpError(400,'Intervalo entre 15 e 1440 minutos.')
        const {data:row,error}=await settings().maybeSingle()
        if(error)throw error
        if(!row)throw new HttpError(409,'Configure primeiro o endpoint de solicitação.')
        if(body.habilitado&&!row.habilitado)throw new HttpError(409,'Libere primeiro o endpoint de solicitação.')
        const statusEndpoint=body.habilitado?approvedClinicalStatusEndpoint(config):null
        const {data:updated,error:saveError}=await admin.from('clinica_tiss_autorizacao_endpoints').update({monitoramento_endpoint:statusEndpoint,monitoramento_intervalo_minutos:interval,atualizado_por:user.id,updated_at:nowIso()}).eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',prior.unidade_id).eq('ambiente',environment).eq('versao_tiss',version).eq('habilitado',row.habilitado).select('versao_tiss').maybeSingle()
        if(saveError||!updated)throw new HttpError(409,'Configuração alterada simultaneamente; atualize o painel.')
        return jsonResponse({success:true,data:{monitoramento_habilitado:Boolean(statusEndpoint),monitoramento_intervalo_minutos:interval}},200,req)
      }
      if(action==='configurar_solicitacao_previa_tiss'){
        if(body?.ambiente!==environment||typeof body?.habilitado!=='boolean')throw new HttpError(400,'Confirme o ambiente e a liberação.')
        const endpoint=priorAuthEndpoint(config.url_base,trim(body?.caminho_endpoint))
        const {error}=await admin.from('clinica_tiss_autorizacao_endpoints').upsert({tenant_id:profile.tenant_id,convenio_id:convenioId,unidade_id:prior.unidade_id,ambiente:environment,versao_tiss:version,endpoint,habilitado:body.habilitado,monitoramento_endpoint:null,atualizado_por:user.id,updated_at:nowIso()},{onConflict:'tenant_id,convenio_id,unidade_id,ambiente,versao_tiss'})
        if(error)throw error
        return jsonResponse({success:true,data:{endpoint,habilitado:body.habilitado,ambiente:environment,versao_tiss:version}},200,req)
      }
      if(prior.status!=='rascunho')throw new HttpError(409,'Somente rascunho prévio pode iniciar solicitação eletrônica.')
      const {data:latest,error:latestError}=await admin.from('clinica_autorizacoes_previas').select('id').eq('tenant_id',profile.tenant_id).eq('solicitacao_id',prior.solicitacao_id).order('versao',{ascending:false}).limit(1).maybeSingle()
      if(latestError)throw latestError
      if(latest?.id!==prior.id)throw new HttpError(409,'Rascunho desatualizado.')
      const {data:beneficiary,error:beneficiaryError}=await admin.from('clinica_beneficiarios').select('numero_carteira,unidade_id,ativo,validade_carteira').eq('tenant_id',profile.tenant_id).eq('paciente_id',prior.paciente_id).eq('convenio_id',convenioId).eq('id',prior.beneficiario_id).maybeSingle()
      if(beneficiaryError)throw beneficiaryError
      if(!beneficiary?.ativo||!trim(beneficiary.numero_carteira)||(beneficiary.unidade_id&&beneficiary.unidade_id!==prior.unidade_id))throw new HttpError(409,'Beneficiário inválido para a unidade.')
      const {data:professional,error:professionalError}=await admin.from('clinica_profissionais').select('id,nome,unidade_id,ativo,codigo_conselho_ans,numero_conselho,uf_conselho,cbo').eq('tenant_id',profile.tenant_id).eq('id',trim(body?.profissional_id)).maybeSingle()
      if(professionalError)throw professionalError
      if(!professional?.ativo||(professional.unidade_id&&professional.unidade_id!==prior.unidade_id)||!professional.codigo_conselho_ans||!professional.numero_conselho||!professional.cbo)throw new HttpError(409,'Selecione o profissional solicitante habilitado, com conselho e CBO cadastrados.')
      const ufCodes:Record<string,string>={RO:'11',AC:'12',AM:'13',RR:'14',PA:'15',AP:'16',TO:'17',MA:'21',PI:'22',CE:'23',RN:'24',PB:'25',PE:'26',AL:'27',SE:'28',BA:'29',MG:'31',ES:'32',RJ:'33',SP:'35',PR:'41',SC:'42',RS:'43',MS:'50',MT:'51',GO:'52',DF:'53',EX:'98'}
      const uf=ufCodes[trim(professional.uf_conselho).toUpperCase()]
      if(!uf)throw new HttpError(409,'UF de conselho profissional inválida.')
      const codes=configuredProviderCodes(config)
      const requested=trim(body?.codigo_prestador_operadora)
      if(codes.length>1&&!requested)throw new HttpError(409,'Selecione o código de prestador homologado.')
      if(requested&&!codes.some(c=>c.codigo===requested)&&requested!==trim(config.codigo_prestador_operadora))throw new HttpError(409,'Código de prestador não configurado.')
      const scoped=requested?withProviderCode(config,requested):config
      const code=requested||trim(scoped._codigo_prestador_resolvido||scoped.codigo_prestador_operadora)||(codes.length===1?codes[0].codigo:'')
      if(!code)throw new HttpError(409,'Código de prestador não identificado.')
      const items=validatePriorAuthItems(prior.itens)
      const date=new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
      if(beneficiary.validade_carteira && trim(beneficiary.validade_carteira)<date)throw new HttpError(409,'Carteira vencida.')
      const indication=trim(body?.indicacao_clinica)
      if(!indication||Array.from(indication).length>500)throw new HttpError(400,'Informe a indicação clínica real, até 500 caracteres.')
      const character=trim(body?.carater_atendimento)
      if(!['1','2'].includes(character)||!['S','N'].includes(trim(body?.atendimento_rn)))throw new HttpError(400,'Informe caráter e indicador de recém-nascido.')
      const number=(await sha256Hex(profile.tenant_id+':'+prior.solicitacao_id)).slice(0,20)
      const reference={ans:operatorAns,carteira:trim(beneficiary.numero_carteira),itens:prior.itens,profissional_id:professional.id,profissional:{nome:professional.nome,conselho:professional.codigo_conselho_ans,numero_conselho:professional.numero_conselho,uf_ans:uf,cbo:professional.cbo},indicacao_clinica:indication,carater_atendimento:character,atendimento_rn:trim(body.atendimento_rn),data_solicitacao:date,etapa_autorizacao:'1'}
      const {data:tenant,error:tenantError}=await admin.from('tenants').select('nome,configuracoes').eq('id',profile.tenant_id).single()
      if(tenantError)throw tenantError
      const requester=trim(tenant.configuracoes?.razao_social||tenant.nome)
      const xml=requestClinicalAuthorizationSadt(scoped,operatorAns,{...reference,numero_guia_prestador:number,numero_carteira:reference.carteira,nome_contratado_solicitante:requester,procedimentos:items})
      const {data:setting,error:settingError}=await settings().maybeSingle()
      if(settingError)throw settingError
      const confirmation=await sha256Hex(JSON.stringify({reference,number,code,requester,version,environment,endpoint:setting?.endpoint||null}))
      const preview={numero_guia_prestador:number,versao_tiss:version,ambiente:environment,validado_xsd:true,confirmacao:confirmation,hash_sha256:await sha256Hex(xml),habilitado:setting?.habilitado===true,transmitido:false}
      if(action==='preparar_solicitacao_previa_tiss')return jsonResponse({success:true,data:preview},200,req)
      if(!setting?.habilitado||body?.confirmar_envio!==true||body?.confirmacao!==confirmation)throw new HttpError(409,'Libere o endpoint e confirme novamente a solicitação validada.')
      const endpoint=priorAuthEndpoint(config.url_base,new URL(setting.endpoint).pathname)
      if(endpoint!==setting.endpoint)throw new HttpError(409,'Domínio de integração alterado; revise a liberação.')
      const {data:opId,error:claimError}=await admin.rpc('clinica_iniciar_solicitacao_previa_tiss',{p_tenant:profile.tenant_id,p_convenio:convenioId,p_unidade:prior.unidade_id,p_previa:prior.id,p_profissional:professional.id,p_ambiente:environment,p_versao:version,p_endpoint:endpoint,p_numero:number,p_codigo:code,p_hash:preview.hash_sha256,p_ref:reference,p_actor:user.id})
      if(claimError||!opId)throw new HttpError(409,'Solicitação já registrada ou alterada. Confira o histórico antes de prosseguir.')
      try{
        const response=await fetchTiss(endpoint,scoped,xml,{detectProviderFault:false,preventRedirect:true})
        const text=await response.text()
        if(!response.ok)throw new HttpError(502,'Resposta HTTP sem confirmação.')
        const result=await finalize({id:opId,numero_guia_prestador:number,versao_tiss:version,ambiente:environment,referencia:reference},text,'webservice',response.status,endpoint)
        return jsonResponse({success:true,data:{...preview,...result,transmitido:true}},200,req)
      }catch{throw new HttpError(409,'Resultado incerto. A tentativa foi registrada. Não reenvie; confira a operadora e importe o recibo.')}
    }

    // Recovery uses the immutable operation references, not today's integration settings.
    if (action === 'recuperar_operacao_clinica' || action === 'listar_operacoes_clinica') {
      requireRole(profile, ADMIN_ROLES)
      const guideId = trim(body?.clinica_guia_id)
      const {data:guide,error:guideError} = await admin.from('clinica_guias_tiss').select('id,unidade_id').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('id',guideId).maybeSingle()
      if (guideError) throw guideError
      if (!guide || !guide.unidade_id || (unidadeId && unidadeId!==guide.unidade_id)) throw new HttpError(404,'Guia não localizada nesta unidade e convênio.')
      const operations = () => admin.from('clinica_tiss_operacoes').select('id,servico,ambiente,estado,versao_tiss,referencia,recibo,iniciado_em,confirmado_em,mensagem_id').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',guide.unidade_id).eq('guia_id',guide.id)
      if (action === 'listar_operacoes_clinica') {
        const {data:rows,error:operationsError} = await operations().order('iniciado_em',{ascending:false}).limit(50)
        if (operationsError) throw operationsError
        const ids = (rows||[]).map((op:any)=>op.id)
        let history:any[] = []
        if (ids.length) {
          const {data:receipts,error:receiptError} = await admin.from('clinica_tiss_operacao_recibos').select('id,operacao_id,estado,origem,recibo,registrado_em').eq('tenant_id',profile.tenant_id).in('operacao_id',ids).order('registrado_em',{ascending:false}).limit(200)
          if (receiptError) throw receiptError
          history=receipts||[]
        }
        return jsonResponse({success:true,data:(rows||[]).map((op:any)=>({...op,recibos:history.filter(r=>r.operacao_id===op.id)}))},200,req)
      }
      const {data:op,error:opError}=await operations().eq('id',trim(body?.operacao_id)).maybeSingle()
      if (opError) throw opError
      if (!op || !['resultado_incerto','pendente'].includes(op.estado)) throw new HttpError(409,'Operação não localizada ou já finalizada.')
      if (body?.confirmar_recuperacao!==true || body?.ambiente!==op.ambiente) throw new HttpError(400,'Confirme o ambiente original da operação.')
      const xml=trim(body?.xml_content)
      if (!xml) throw new HttpError(400,'Informe o XML original do recibo.')
      const ref=op.referencia||{}
      const expected={ans:operatorAns,guide:trim(ref.numero_guia_prestador),operatorGuide:trim(ref.numero_guia_operadora),protocol:trim(ref.protocolo)}
      const receipt=op.servico==='envio_documentos'
        ? parseClinicalDocumentReceipt(xml,op.versao_tiss,{...expected,document:trim(ref.numero_documento),lot:trim(ref.numero_lote)})
        : parseClinicalCancellationReceipt(xml,op.versao_tiss,{...expected,nature:trim(ref.natureza)})
      const queued=await persistIncomingXml({admin,userId:user.id,tenantId:profile.tenant_id,convenioId,expectedType:'RETORNO_TECNICO_INFORMATIVO',endpoint:'recuperacao_manual_operacao',httpStatus:200,requestedVersion:op.versao_tiss,xml,origem:'upload_manual',metadataExtra:{contexto:'clinica',clinica_guia_id:guide.id,unidade_id:guide.unidade_id,operacao_clinica_id:op.id,ambiente:op.ambiente,recuperacao_manual:true}})
      const {data:confirmed,error:confirmError}=await admin.rpc('clinica_confirmar_operacao_tiss',{p_tenant_id:profile.tenant_id,p_convenio_id:convenioId,p_unidade_id:guide.unidade_id,p_guia_id:guide.id,p_operacao_id:op.id,p_mensagem_id:queued.id,p_hash:queued.hash_sha256,p_recibo:receipt,p_origem:'recuperacao_manual',p_user_id:user.id})
      if (confirmError||!confirmed) throw new HttpError(409,'Recibo preservado, mas vínculo ou estado divergente. Confira a operação original.')
      return jsonResponse({success:true,data:{...confirmed,recibo:receipt,alteracao_financeira:false,alteracao_cadastro:false}},200,req)
    }

    if (['preparar_documento_clinica','preparar_cancelamento_clinica','enviar_documento_clinica','enviar_cancelamento_clinica','obter_servicos_clinica','configurar_servico_clinica'].includes(action)) {
      requireRole(profile, ADMIN_ROLES)
      const guideId = trim(body?.clinica_guia_id)
      if (!guideId) throw new HttpError(400, 'Selecione uma guia clínica.')
      const { data: guide, error: guideError } = await admin.from('clinica_guias_tiss')
        .select('id,tenant_id,convenio_id,unidade_id,paciente_id,atendimento_id,numero_guia_prestador,numero_guia_operadora,numero_lote,protocolo,versao_tiss,status,campos_tiss,updated_at')
        .eq('tenant_id', profile.tenant_id).eq('convenio_id', convenioId).eq('id', guideId).maybeSingle()
      if (guideError) throw guideError
      if (!guide || !trim(guide.numero_guia_prestador)) throw new HttpError(404, 'Guia clínica numerada não localizada para este convênio.')
      if (unidadeId && unidadeId !== trim(guide.unidade_id)) throw new HttpError(409, 'Unidade incompatível com a guia.')
      const send = action === 'enviar_documento_clinica' || action === 'enviar_cancelamento_clinica'
      if (!guide.unidade_id) throw new HttpError(409, 'Guia sem unidade definida.')
      const loaded = await loadOperationalConfig(admin, profile.tenant_id, convenioId, trim(guide.unidade_id), 'Preparação de XML clínico')
      const config = assertConfigActive(loaded)
      const version = assertTissVersion(guide.versao_tiss)
      if (!TISS_PACKAGED_XSD_VERSIONS.includes(version) || (Array.isArray(config.versoes_aceitas) && !config.versoes_aceitas.includes(version))) throw new HttpError(409, 'Versão registrada na guia não habilitada na integração.')
      config.versao_padrao = version
      const environment = String(config.integration_environment || 'PRODUCTION').toUpperCase()
      if (!['HOMOLOG','PRODUCTION'].includes(environment)) throw new HttpError(409, 'Ambiente de integração inválido.')
      const settings = () => admin.from('clinica_tiss_servicos_liberados').select('servico,habilitado,ambiente,updated_at').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',guide.unidade_id).eq('ambiente',environment)
      if (action === 'configurar_servico_clinica' || action === 'obter_servicos_clinica') {
        if (action === 'configurar_servico_clinica') {
          const service = trim(body?.servico)
          if (!['envio_documentos','cancelamento_guia'].includes(service) || typeof body?.habilitado !== 'boolean' || body?.ambiente !== environment) throw new HttpError(400,'Serviço, ambiente ou liberação inválidos.')
          let endpointHash: string | null = null
          if (body.habilitado) {
            const channel = await loadClinicTransmissionConfig(admin,profile.tenant_id,convenioId)
            if (channel.tiss_modo_envio !== 'webservice') throw new HttpError(409,'Convênio configurado para portal/XML.')
            const kind = service === 'envio_documentos' ? 'documentos' : 'cancelamento'
            if (!trim(config[service === 'envio_documentos' ? 'url_documentos' : 'url_cancelamento']) && !isCarePlusProvider(config) && !isOrizonProvider(config)) throw new HttpError(409,'Configure o endpoint oficial do serviço antes de liberá-lo.')
            endpointHash = await sha256Hex(endpointFor(config,kind))
          }
          const {error: settingError} = await admin.from('clinica_tiss_servicos_liberados').upsert({tenant_id:profile.tenant_id,convenio_id:convenioId,unidade_id:guide.unidade_id,servico:service,ambiente:environment,habilitado:body.habilitado,hash_endpoint:endpointHash,atualizado_por:user.id,updated_at:nowIso()},{onConflict:'tenant_id,convenio_id,unidade_id,servico,ambiente'})
          if (settingError) throw settingError
        }
        const {data: enabled,error: settingsError} = await settings()
        if (settingsError) throw settingsError
        const {data: operations,error: operationsError} = await admin.from('clinica_tiss_operacoes').select('id,servico,estado,ambiente,referencia,recibo,iniciado_em,confirmado_em').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',guide.unidade_id).eq('guia_id',guide.id).order('iniciado_em',{ascending:false}).limit(30)
        if (operationsError) throw operationsError
        return jsonResponse({success:true,data:{ambiente:environment,servicos:enabled||[],operacoes:operations||[]}},200,req)
      }
      if (guide.status === 'cancelada') throw new HttpError(409, 'A guia já está cancelada.')
      // Ambiguous provider scopes must be resolved explicitly by an admin from existing mappings.
      const codes = configuredProviderCodes(config)
      const requestedCode = trim(body?.codigo_prestador_operadora)
      if (requestedCode && !codes.some(item => item.codigo === requestedCode) && requestedCode !== trim(config.codigo_prestador_operadora)) {
        throw new HttpError(400, 'Código de prestador não configurado para este convênio/unidade.')
      }
      if (codes.length > 1 && !requestedCode) throw new HttpError(409, 'Há múltiplos códigos de prestador. Selecione o código correspondente à guia.')
      const scoped = requestedCode ? withProviderCode(config, requestedCode) : config
      const providerCode = requestedCode || trim(scoped._codigo_prestador_resolvido || scoped.codigo_prestador_operadora) || (codes.length === 1 ? codes[0].codigo : '')
      if (!providerCode) throw new HttpError(409,'Código do prestador não identificado para esta operação.')
      const nature = trim(body?.natureza_guia)
      if (!['1','2','3'].includes(nature)) throw new HttpError(400, 'Informe a natureza da guia TISS (solicitação, faturamento ou recurso).')
      const execute = async (service: string, xml: string, reference: Record<string, any>, stableKey: string, preview: Record<string,any>) => {
        const key = await sha256Hex(stableKey)
        const confirmation = await sha256Hex(JSON.stringify({key,reference,version,environment,providerCode}))
        const prepared = { ...preview, versao_tiss:version, validado_xsd:true, hash_sha256:await sha256Hex(xml), confirmacao:confirmation, ambiente:environment, transmitido:false, modo:'preparacao' }
        if (!send) return jsonResponse({success:true,data:prepared},200,req)
        if (body?.confirmacao !== confirmation || body?.confirmar_envio !== true) throw new HttpError(409,'Valide novamente os dados e confirme a transmissão.')
        if (!['1','2'].includes(nature)) throw new HttpError(409,'Envio de documento de recurso exige vínculo específico no módulo Recursos.')
        if (nature === '2' && (!['enviada','protocolada','processada'].includes(guide.status) || !trim(guide.protocolo))) throw new HttpError(409,'Envio de faturamento exige guia transmitida com protocolo.')
        if (nature === '1' && !trim(guide.numero_guia_operadora)) throw new HttpError(409,'Solicitação sem número da operadora.')
        const channel = await loadClinicTransmissionConfig(admin,profile.tenant_id,convenioId)
        if (channel.tiss_modo_envio !== 'webservice') throw new HttpError(409,'Convênio configurado para portal/XML.')
        const {data: enabled,error: settingsError} = await settings()
        if (settingsError) throw settingsError
        if (!(enabled || []).some((item: any)=>item.servico===service && item.habilitado===true)) throw new HttpError(409,'Serviço não liberado para esta unidade, convênio e ambiente.')
        // The original and all consolidated attendances must be real.
        const originIds = Array.isArray(guide.campos_tiss?.consolidacaoAutorizacao?.guiasOrigem) ? [...new Set(guide.campos_tiss.consolidacaoAutorizacao.guiasOrigem.map(trim).filter(Boolean))] : []
        if (originIds.length > 100) throw new HttpError(409,'Composição consolidada excede o limite.')
        let attendanceIds = [guide.atendimento_id]
        if (originIds.length) {
          const {data: origins,error: originError} = await admin.from('clinica_guias_tiss').select('atendimento_id').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',guide.unidade_id).eq('paciente_id',guide.paciente_id).in('id',originIds)
          if (originError) throw originError
          if ((origins||[]).length!==originIds.length) throw new HttpError(409,'Composição consolidada divergente.')
          attendanceIds = [...new Set([...attendanceIds,...(origins||[]).map((g:any)=>g.atendimento_id)])]
        }
        const {data: attendances,error: attendanceError} = await admin.from('clinica_atendimentos').select('id,metadata').eq('tenant_id',profile.tenant_id).in('id',attendanceIds)
        if (attendanceError) throw attendanceError
        if ((attendances||[]).length!==attendanceIds.length || (attendances||[]).some((item:any)=>String(item.metadata?.simulacao_teste)==='true'||String(item.metadata?.nao_enviar_a_operadora)==='true')) throw new HttpError(409,'Operação de simulação não pode ser transmitida.')
        const endpointField = service === 'envio_documentos' ? 'url_documentos' : 'url_cancelamento'
        if (!trim(scoped[endpointField]) && !isCarePlusProvider(scoped) && !isOrizonProvider(scoped)) throw new HttpError(409,'Endpoint oficial do serviço não configurado.')
        const endpoint = endpointFor(scoped,service==='envio_documentos'?'documentos':'cancelamento')
        const {data: operationId,error: claimError} = await admin.rpc('clinica_iniciar_operacao_tiss',{
          p_tenant_id:profile.tenant_id,p_convenio_id:convenioId,p_unidade_id:guide.unidade_id,p_guia_id:guide.id,p_guia_updated_at:guide.updated_at,
          p_servico:service,p_ambiente:environment,p_chave:key,p_hash:prepared.hash_sha256,p_endpoint_hash:await sha256Hex(endpoint),p_versao:version,p_codigo:providerCode,p_referencia:reference,p_user_id:user.id,
        })
        if (claimError || !operationId) throw new HttpError(409,'Operação já registrada ou indisponível; confira o histórico. Não reenvie automaticamente.')
        try {
          const response = await fetchTiss(endpoint,scoped,xml,{detectProviderFault:false,preventRedirect:true})
          const text = await response.text()
          if (!response.ok) throw new HttpError(502,'Resposta HTTP sem confirmação.')
          const expected = { ans:operatorAns, guide:trim(guide.numero_guia_prestador), operatorGuide:trim(guide.numero_guia_operadora), protocol:trim(guide.protocolo) }
          const receipt = service==='envio_documentos'
            ? parseClinicalDocumentReceipt(text,version,{...expected,document:reference.numero_documento,lot:trim(guide.numero_lote)})
            : parseClinicalCancellationReceipt(text,version,{...expected,nature})
          const queued = await persistIncomingXml({admin,userId:user.id,tenantId:profile.tenant_id,convenioId,expectedType:'RETORNO_TECNICO_INFORMATIVO',endpoint,httpStatus:response.status,requestedVersion:version,xml:text,origem:'webservice',metadataExtra:{contexto:'clinica',clinica_guia_id:guide.id,unidade_id:guide.unidade_id,operacao_clinica_id:operationId}})
          const state = service==='envio_documentos' ? 'recebido' : ('cancelamento_confirmado' in receipt && receipt.cancelamento_confirmado) ? 'confirmado' : ('pendente' in receipt && receipt.pendente) ? 'pendente' : 'nao_cancelado'
          if (queued.convenio_id!==convenioId || queued.tipo_mensagem!=='RETORNO_TECNICO_INFORMATIVO' || (queued.metadata?.operacao_clinica_id && queued.metadata.operacao_clinica_id!==operationId)) throw new HttpError(409,'Recibo arquivado com vínculo divergente.')
          const {data: updated,error: updateError} = await admin.rpc('clinica_confirmar_operacao_tiss',{p_tenant_id:profile.tenant_id,p_convenio_id:convenioId,p_unidade_id:guide.unidade_id,p_guia_id:guide.id,p_operacao_id:operationId,p_mensagem_id:queued.id,p_hash:queued.hash_sha256,p_recibo:receipt,p_origem:'webservice',p_user_id:user.id})
          if (updateError || !updated) throw new HttpError(409,'Confirmação local não concluída.')
          // Cancellation receipt is evidence, never release sessions or mutate a financial record here.
          return jsonResponse({success:true,data:{...preview,versao_tiss:version,ambiente:environment,validado_xsd:true,transmitido:true,modo:'transmissao',operacao_id:operationId,estado:state,recibo:receipt,alteracao_financeira:false,alteracao_cadastro:false}},200,req)
        } catch {
          throw new HttpError(409,'Resultado da transmissão incerto. A tentativa foi registrada; confira a operadora e o histórico. Não reenvie.')
        }
      }
      if (action === 'preparar_cancelamento_clinica' || action === 'enviar_cancelamento_clinica') {
        if (nature === '3') throw new HttpError(400, 'Cancelamento de recurso exige o fluxo de Recursos de Glosa.')
        if (nature === '2' && !['enviada','protocolada','processada'].includes(guide.status)) throw new HttpError(409, 'Cancelamento eletrônico de faturamento exige guia já enviada.')
        if (nature === '1' && !trim(guide.numero_guia_operadora)) throw new HttpError(409, 'Solicitação sem identificação da operadora; confira a autorização antes de preparar cancelamento.')
        const xml = requestClinicalCancellation(scoped, operatorAns, { guias: [{ tipo_guia: nature, numero_guia_prestador: guide.numero_guia_prestador, numero_guia_operadora: guide.numero_guia_operadora, numero_protocolo: guide.protocolo }] })
        return execute('cancelamento_guia',xml,{natureza:nature,numero_guia_prestador:guide.numero_guia_prestador,numero_guia_operadora:guide.numero_guia_operadora||null,protocolo:guide.protocolo||null},'cancelamento:'+guide.id+':'+nature,{servico:'cancelamento_guia',guia_id:guide.id,numero_guia_prestador:guide.numero_guia_prestador})
      }
      const attachmentId = trim(body?.anexo_id)
      const { data: attachment, error: attachmentError } = await admin.from('clinica_anexos')
        .select('id,tenant_id,paciente_id,atendimento_id,storage_path,tamanho_bytes,nome_arquivo')
        .eq('tenant_id', profile.tenant_id).eq('id', attachmentId).maybeSingle()
      if (attachmentError) throw attachmentError
      if (!attachment) throw new HttpError(404, 'Anexo não localizado nesta organização.')
      const originIds = Array.isArray(guide.campos_tiss?.consolidacaoAutorizacao?.guiasOrigem)
        ? guide.campos_tiss.consolidacaoAutorizacao.guiasOrigem.map(trim).filter(Boolean).slice(0, 100) : []
      let originAttendanceIds: string[] = []
      if (originIds.length) {
        let originQuery = admin.from('clinica_guias_tiss').select('atendimento_id')
          .eq('tenant_id', profile.tenant_id).eq('convenio_id', convenioId).eq('paciente_id', guide.paciente_id).in('id', originIds)
        originQuery = guide.unidade_id ? originQuery.eq('unidade_id', guide.unidade_id) : originQuery.is('unidade_id', null)
        const { data: origins, error: originsError } = await originQuery
        if (originsError) throw originsError
        originAttendanceIds = (origins || []).map((item: any) => trim(item.atendimento_id))
      }
      if (!clinicalAttachmentMatchesGuide(attachment, guide, originAttendanceIds)) throw new HttpError(409, 'Documento pertence a outro paciente ou atendimento.')
      const storagePath = privateClinicalAttachmentPath(attachment)
      if (!storagePath) throw new HttpError(409, 'Anexo fora do armazenamento clínico privado.')
      if (Number(attachment.tamanho_bytes || 0) > TISS_DOCUMENT_MAX_BYTES) throw new HttpError(413, 'Documento excede 12 MiB.')
      const { data: blob, error: downloadError } = await admin.storage.from('anexos').download(storagePath)
      if (downloadError || !blob) throw new HttpError(404, 'Arquivo privado do anexo indisponível.')
      if (!blob.size || blob.size > TISS_DOCUMENT_MAX_BYTES) throw new HttpError(413, 'Documento vazio ou superior a 12 MiB.')
      const bytes = new Uint8Array(await blob.arrayBuffer())
      const format = detectTissDocumentFormat(bytes)
      if (!format) throw new HttpError(400, 'Formato não reconhecido. São aceitos PDF, JPEG, PNG ou TIFF não assinados.')
      const type = trim(body?.tipo_documento)
      if (!/^(0[1-9]|1[0-7])$/.test(type)) throw new HttpError(400, 'Selecione o tipo oficial de documento TISS.')
      const documentHash = await sha256Hex(encodeTissDocumentBase64(bytes))
      const number = (await sha256Hex(documentHash + ':' + guide.id + ':' + type + ':' + nature)).slice(0, 20)
      const xml = requestClinicalDocument(scoped, operatorAns, {
        numero_lote: guide.numero_lote, numero_protocolo: guide.protocolo, numero_guia_prestador: guide.numero_guia_prestador, numero_guia_operadora: guide.numero_guia_operadora,
        numero_documento: number, natureza_guia: nature, formato_documento: format, tipo_documento: type,
        documento_base64: encodeTissDocumentBase64(bytes),
      })
      // Never expose the binary, request XML, credentials or signed storage URL in the response.
      return execute('envio_documentos',xml,{natureza:nature,numero_guia_prestador:guide.numero_guia_prestador,numero_guia_operadora:guide.numero_guia_operadora||null,protocolo:guide.protocolo||null,numero_lote:guide.numero_lote||null,anexo_id:attachment.id,numero_documento:number,tipo_documento:type,formato_documento:format,hash_documento:documentHash},'documento:'+guide.id+':'+documentHash+':'+type+':'+nature,{servico:'envio_documentos',guia_id:guide.id,numero_guia_prestador:guide.numero_guia_prestador,anexo_id:attachment.id,numero_documento:number,formato_documento:format,tamanho_bytes:bytes.length})
    }

    if (action === 'obter_configuracao') {
      requireRole(profile, ADMIN_ROLES)
      return jsonResponse({ success: true, data: sanitizeConfig(await loadConfig(admin, profile.tenant_id, convenioId, unidadeId)) }, 200, req)
    }
    if (action === 'pausar_automacao_tiss') {
      requireRole(profile, ADMIN_ROLES)
      if (body?.confirmar_pausa !== true) throw new HttpError(400, 'Confirme a pausa da automação.')
      if (unidadeId) await requireIntegrationUnitForConvenio(admin, profile.tenant_id, convenioId, unidadeId)
      const stored = await scopedStoredConfig(admin, profile.tenant_id, convenioId, unidadeId)
      if (!stored) throw new HttpError(404, 'Não existe configuração própria neste escopo.')
      let query = admin.from(unidadeId ? 'convenios_integracao_unidades' : 'convenios_integracao')
        .update({ sincronizacao_automatica: false, updated_at: nowIso() })
        .eq('id', stored.id).eq('convenio_id', convenioId)
      if (unidadeId) query = query.eq('tenant_id', profile.tenant_id).eq('unidade_id', unidadeId)
      const { data, error } = await query.select('id,sincronizacao_automatica').single()
      if (error) throw error
      return jsonResponse({ success: true, data }, 200, req)
    }
    if (action === 'salvar_configuracao') {
      requireRole(profile, ADMIN_ROLES)
      return jsonResponse({ success: true, data: await saveConfig(admin, profile.tenant_id, convenioId, unidadeId, body?.config || {}) }, 200, req)
    }
    if (action === 'remover_configuracao_unidade') {
      requireRole(profile, ADMIN_ROLES)
      return jsonResponse({ success: true, data: await removeUnitConfig(admin, profile.tenant_id, convenioId, unidadeId) }, 200, req)
    }
    if (action === 'reprocessar_mensagem_tiss') return jsonResponse({ success: true, data: await reprocessMessage(admin, profile, user.id, convenioId, trim(body?.mensagem_id)) }, 200, req)
    if (action === 'ignorar_mensagem_tiss') return jsonResponse({ success: true, data: await ignoreMessage(admin, profile, user.id, convenioId, trim(body?.mensagem_id)) }, 200, req)
    if (action === 'obter_parametros_tiss') {
      const publicConfig = await loadConfig(admin, profile.tenant_id, convenioId, unidadeId)
      return jsonResponse({ success: true, data: { versao_padrao: publicConfig.versao_padrao || TISS_DEFAULT_VERSION, versoes_aceitas: publicConfig.versoes_aceitas || TISS_SUPPORTED_VERSIONS, ativo: publicConfig.ativo !== false, prestador_codigos: configuredProviderCodes(publicConfig), ...unitMetadata(publicConfig) } }, 200, req)
    }

    if (action === 'testar_conexao') {
      requireRole(profile, ADMIN_ROLES)
      const config = assertConfigActive(await loadConfig(admin, profile.tenant_id, convenioId, unidadeId))
      const requestedVersion = assertTissVersion(config.versao_padrao || TISS_DEFAULT_VERSION)
      const mappings = configuredProviderCodes(config)
      const testConfigs = mappings.length > 1 ? mappings.map((item) => withProviderCode(config, item.codigo)) : [configForInput(config, body)]
      const resultados = []
      for (const scopedConfig of testConfigs) {
        const endpoint = endpointFor(scopedConfig, 'status_protocolo')
        const protocol = `9${Date.now()}${resultados.length}`.slice(-12)
        const requestXml = requestStatusProtocol(scopedConfig, operatorAns, protocol)
        const response = await fetchTiss(endpoint, scopedConfig, requestXml)
        const text = await response.text(); const soap = requireSoapSuccessOrFault(response, text)
        await logIntegration(admin, profile.tenant_id, convenioId, 'TESTE_CONEXAO', endpoint, response.status, soap, requestXml.length, '', configUnitId(config))
        resultados.push({ ok: soap, http_status: response.status, codigo_prestador_operadora: trim(scopedConfig?._codigo_prestador_resolvido) || trim(scopedConfig?.codigo_prestador_operadora) })
      }
      return jsonResponse({ success: true, data: { ok: resultados.every((item) => item.ok), versao_tiss: requestedVersion, auth_type: config.auth_type, resultados, ...unitMetadata(config) } }, 200, req)
    }

    if (action === 'gerar_xml_lote_clinica') {
      const loteId = trim(body?.clinica_lote_id)
      const lote = await requireClinicalLot(admin, profile.tenant_id, convenioId, loteId)
      if (!['rascunho','pronto_envio'].includes(trim(lote.status)) || lote.metadata?.envio_webservice?.estado === 'resultado_incerto') throw new HttpError(409, 'Lote fechado ou transmissão pendente de conferência. XML preservado.')
      if (['enviado', 'protocolado', 'processado'].includes(trim(lote.status))) {
        throw new HttpError(409, 'O XML de um lote já enviado/protocolado não pode ser regenerado.')
      }

      const currentVersion = await resolveClinicalCurrentVersion(admin, profile.tenant_id, convenioId)
      if (currentVersion !== assertTissVersion(lote.versao_tiss)) {
        throw new HttpError(409, `O lote foi criado em TISS ${lote.versao_tiss}, mas o convênio está com TISS ${currentVersion} vigente. Crie um novo lote na versão vigente.`)
      }

      const channel = await loadClinicTransmissionConfig(admin, profile.tenant_id, convenioId)
      const generationData = await loadClinicalLotGenerationData(admin, profile.tenant_id, lote)
      const config = await resolveClinicalGenerationConfig(
        admin,
        profile.tenant_id,
        convenioId,
        lote,
        generationData,
        channel,
      )

      const serviceDates = generationData.guides.flatMap((guide: any) =>
        (guide.items || []).map((item: any) => trim(item?.data_execucao).slice(0, 10)).filter(Boolean)
      ).sort()
      const rulesDate = serviceDates[0] || nowIso().slice(0, 10)
      const { data: providerRules, error: providerRulesError } = await admin.rpc('obter_regras_prestador_tiss_runtime', {
        p_tenant_id: profile.tenant_id,
        p_convenio_id: convenioId,
        p_unidade_id: generationData.effectiveUnitId || lote.unidade_id || null,
        p_data: rulesDate,
      })
      if (providerRulesError) throw providerRulesError

      const guideType = String(generationData.guides[0]?.guide?.tipo_guia || 'TODAS')
      const configDates = [...new Set(serviceDates.length ? serviceDates : [rulesDate])]
      const resolvedConfigs = await Promise.all(configDates.map(async (date) => {
        const result = await admin.rpc('obter_configuracao_xml_tiss_runtime', {
          p_tenant_id: profile.tenant_id,
          p_convenio_id: convenioId,
          p_unidade_id: generationData.effectiveUnitId || lote.unidade_id || null,
          p_versao_tiss: String(lote.versao_tiss),
          p_tipo_guia: guideType,
          p_data: date,
          p_canal: channel.tiss_modo_envio === 'webservice' ? 'WEBSERVICE' : 'PORTAL_XML',
        })
        if (result.error) throw result.error
        return { date, configuration: result.data && typeof result.data === 'object' ? result.data : {} }
      }))
      const distinctProfiles = new Set(resolvedConfigs.map((entry) => JSON.stringify(entry.configuration)))
      if (distinctProfiles.size > 1) {
        throw new HttpError(409, 'O lote abrange datas com configurações XML diferentes por vigência. Separe o lote por período para garantir que cada guia use a regra vigente.')
      }
      const xmlConfiguration = resolvedConfigs[0]?.configuration || {}

      const generated = buildClinicalLotTissXml({
        config,
        operatorAns,
        lot: lote,
        channel: channel.tiss_modo_envio,
        providerRules: Array.isArray(providerRules) ? providerRules : [],
        xmlConfiguration: xmlConfiguration && typeof xmlConfiguration === 'object' ? xmlConfiguration : {},
        guides: generationData.guides,
      })
      const compatibility = assertXmlTissCompatibility(generated.xml, config)
      // A montagem só é liberada após validação do XSD oficial da versão exata.
      // Não há fallback silencioso para versões sem schema homologado no runtime.
      const xsdValidation = assertTissPayloadBeforeTransport(config, generated.xml)

      const schema = schemaDefinitionForVersion(compatibility.version)
      const generatedAt = nowIso()
      const metadata = {
        ...(lote.metadata || {}),
        xml_tiss: {
          gerado_em: generatedAt,
          formato: generated.format,
          tipo_guia: generated.type,
          quantidade_guias: generated.count,
          versao_tiss: generated.version,
          validacao_xsd: xsdValidation.validated === true,
          schema_validado: xsdValidation.schema || null,
          schema_manifest_sha256: xsdValidation.source_manifest_sha256 || null,
        },
      }

      const { data: updated, error: updateError } = await admin
        .from('clinica_lotes_tiss')
        .update({
          xml_enviado: generated.xml,
          xml_gerado_em: generatedAt,
          modo_envio: channel.tiss_modo_envio,
          unidade_id: generationData.effectiveUnitId || lote.unidade_id || null,
          metadata,
          updated_at: generatedAt,
        })
        .eq('id', lote.id)
        .eq('tenant_id', profile.tenant_id)
        .eq('updated_at', lote.updated_at)
        .select('id,numero_lote,versao_tiss,status,modo_envio,xml_gerado_em,xml_enviado,metadata')
        .single()
      if (updateError) throw updateError

      return jsonResponse({
        success: true,
        data: {
          ...updated,
          schema,
          tipo_guia: generated.type,
          quantidade_guias: generated.count,
          formato_xml: generated.format,
          validacao_xsd: xsdValidation.validated === true ? 'validado' : 'compatibilidade_de_schema',
          portal_tiss_url: channel.portal_tiss_url || null,
        },
      }, 200, req)
    }

    if (action === 'registrar_xml_lote_clinica') {
      const loteId = trim(body?.clinica_lote_id)
      const lote = await requireClinicalLot(admin, profile.tenant_id, convenioId, loteId)
      if (!['rascunho','pronto_envio'].includes(trim(lote.status)) || lote.metadata?.envio_webservice?.estado === 'resultado_incerto') throw new HttpError(409, 'Lote fechado ou transmissão pendente de conferência. XML preservado.')
      const xml = trim(body?.xml_content)
      if (!xml || !xml.startsWith('<')) throw new HttpError(400, 'XML TISS do lote clínico não informado.')

      const xmlVersion = assertTissVersion(detectTissVersion(xml))
      const currentVersion = await resolveClinicalCurrentVersion(admin, profile.tenant_id, convenioId)
      if (xmlVersion !== assertTissVersion(lote.versao_tiss)) {
        throw new HttpError(409, `O XML está na versão ${xmlVersion}, mas o lote foi criado na versão ${lote.versao_tiss}.`)
      }
      if (xmlVersion !== currentVersion) {
        throw new HttpError(409, `O convênio está com TISS ${currentVersion} vigente; regenere o XML do lote antes do envio.`)
      }

      const schema = schemaDefinitionForVersion(xmlVersion)
      if (!schema) throw new HttpError(400, `Não existe mapeamento de schema para TISS ${xmlVersion}.`)
      const channel = await loadClinicTransmissionConfig(admin, profile.tenant_id, convenioId)
      const { data: linksRegistro, error: linksRegistroError } = await admin
        .from('clinica_lote_guias')
        .select('guia_id')
        .eq('tenant_id', profile.tenant_id)
        .eq('lote_id', lote.id)
      if (linksRegistroError) throw linksRegistroError
      const guideIdsRegistro = [...new Set((linksRegistro || []).map((row: any) => trim(row.guia_id)).filter(Boolean))]
      const { data: guidesRegistro, error: guidesRegistroError } = guideIdsRegistro.length
        ? await admin.from('clinica_guias_tiss').select('id,campos_tiss,numero_guia_prestador,convenio_id,unidade_id').eq('tenant_id', profile.tenant_id).in('id', guideIdsRegistro)
        : { data: [], error: null }
      if (guidesRegistroError) throw guidesRegistroError
      const requiresConsolidatedXsd = (guidesRegistro || []).some((guide: any) => Boolean(guide?.campos_tiss?.consolidacaoAutorizacao))
      const loadedXsdConfig = assertConfigActive(await loadOperationalConfig(
        admin, profile.tenant_id, convenioId, trim(lote.unidade_id), 'Validação XSD do lote clínico',
      ))
      const xsdConfig = await applyClinicalTissVersion(admin, profile.tenant_id, convenioId, loadedXsdConfig, {
        ...body, contexto: 'clinica', clinica_lote_id: lote.id,
      })
      const xsdValidation = channel.tiss_exigir_validacao_xml || requiresConsolidatedXsd
        ? assertTissPayloadBeforeTransport(xsdConfig, xml)
        : { validated: false, version: xmlVersion, schema: null, source_manifest_sha256: null, root: null }
      if (!guideIdsRegistro.length || (guidesRegistro || []).length !== guideIdsRegistro.length || (guidesRegistro || []).some((guide: any) => guide.convenio_id !== convenioId || guide.unidade_id !== lote.unidade_id || !trim(guide.numero_guia_prestador))) throw new HttpError(409, 'Guia ausente ou incompatível com o lote.')
      assertClinicalLotRequest(xml, xmlVersion, { lot: trim(lote.numero_lote), ans: operatorAns, guides: (guidesRegistro || []).map((guide: any) => trim(guide.numero_guia_prestador)) }, channel.tiss_modo_envio)
      await persistClinicalLotXmlVersion({ admin, tenantId: profile.tenant_id, userId: user.id, lote, xml, versaoTiss: xmlVersion, origem: 'registro_manual', validacaoXsd: xsdValidation.validated === true })

      const metadata = {
        ...(lote.metadata || {}),
        xml_tiss: {
          ...(lote.metadata?.xml_tiss || {}),
          gerado_em: nowIso(),
          versao_tiss: xmlVersion,
          validacao_xsd: xsdValidation.validated === true,
          schema_validado: xsdValidation.schema || null,
          schema_manifest_sha256: xsdValidation.source_manifest_sha256 || null,
        },
      }
      const { data: updated, error: updateError } = await admin
        .from('clinica_lotes_tiss')
        .update({
          xml_enviado: xml,
          xml_gerado_em: nowIso(),
          modo_envio: channel.tiss_modo_envio,
          metadata,
          updated_at: nowIso(),
        })
        .eq('id', lote.id)
        .eq('tenant_id', profile.tenant_id)
        .eq('updated_at', lote.updated_at)
        .select('id,numero_lote,versao_tiss,status,modo_envio,xml_gerado_em')
        .single()
      if (updateError) throw updateError

      return jsonResponse({
        success: true,
        data: {
          ...updated,
          schema,
          portal_tiss_url: channel.portal_tiss_url || null,
          validacao_xsd: xsdValidation.validated ? 'validado' : 'compatibilidade_de_schema',
        },
      }, 200, req)
    }

    if (action === 'enviar_lote_clinica') {
      const loteId = trim(body?.clinica_lote_id)
      const lote = await requireClinicalLot(admin, profile.tenant_id, convenioId, loteId)
      if (!['rascunho','pronto_envio'].includes(trim(lote.status)) || trim(lote.protocolo) || lote.metadata?.envio_webservice?.estado === 'resultado_incerto') throw new HttpError(409, 'Lote já enviado ou com transmissão pendente de conferência. Não reenvie automaticamente.')

      // Segurança: verificar as guias reais vinculadas antes de qualquer fetchTiss.
      // Geração/download do XML de simulação são permitidos, transmissão não.
      const { data: linksEnvio, error: linksEnvioError } = await admin
        .from('clinica_lote_guias')
        .select('guia_id')
        .eq('tenant_id', profile.tenant_id)
        .eq('lote_id', lote.id)
      if (linksEnvioError) throw linksEnvioError

      const idsGuiasEnvio = [...new Set(
        (linksEnvio || []).map((row: any) => trim(row.guia_id)).filter(Boolean),
      )]
      if (!idsGuiasEnvio.length) throw new HttpError(409, 'Lote clínico sem guias vinculadas.')

      const { data: guiasEnvio, error: guiasEnvioError } = await admin
        .from('clinica_guias_tiss')
        .select('id,atendimento_id,campos_tiss,numero_guia_prestador,convenio_id,unidade_id,status')
        .eq('tenant_id', profile.tenant_id)
        .in('id', idsGuiasEnvio)
      if (guiasEnvioError) throw guiasEnvioError
      if ((guiasEnvio || []).length !== idsGuiasEnvio.length) {
        throw new HttpError(409, 'Há guias indisponíveis no lote TISS.')
      }
      if ((guiasEnvio || []).some((guide: any) => guide.convenio_id !== convenioId || guide.unidade_id !== lote.unidade_id || guide.status !== 'em_lote' || !trim(guide.numero_guia_prestador))) throw new HttpError(409, 'Guia fora do convênio/unidade, sem número ou com envio anterior.')
      // A validação XSD é executada abaixo sobre o XML exato que será transmitido.
      // Não confiar apenas no marcador salvo durante uma geração anterior.
      const atendimentosEnvio = [...new Set(
        (guiasEnvio || []).map((guia: any) => trim(guia.atendimento_id)).filter(Boolean),
      )]
      if (atendimentosEnvio.length !== idsGuiasEnvio.length) {
        // Um mesmo atendimento pode ter mais de uma guia. Não pressupor 1:1.
        if (!atendimentosEnvio.length) throw new HttpError(409, 'Guias sem atendimentos vinculados.')
      }

      const { data: atendimentosComEnvio, error: atendimentosEnvioError } = await admin
        .from('clinica_atendimentos')
        .select('id,metadata')
        .eq('tenant_id', profile.tenant_id)
        .in('id', atendimentosEnvio)
      if (atendimentosEnvioError) throw atendimentosEnvioError
      if ((atendimentosComEnvio || []).length !== atendimentosEnvio.length) {
        throw new HttpError(409, 'Atendimento do lote não encontrado para validar a transmissão.')
      }
      if ((atendimentosComEnvio || []).some((atendimento: any) =>
        String(atendimento?.metadata?.simulacao_teste) === 'true'
        || String(atendimento?.metadata?.nao_enviar_a_operadora) === 'true'
      )) {
        throw new HttpError(409,
          'LOTE_DE_SIMULACAO_NAO_PODE_SER_ENVIADO: é permitido gerar e baixar o XML para testar, mas não transmiti-lo à operadora.')
      }

      const channel = await loadClinicTransmissionConfig(admin, profile.tenant_id, convenioId)
      if (channel.tiss_modo_envio !== 'webservice') {
        throw new HttpError(409, 'Este convênio está configurado para envio pelo Portal/XML. Gere o XML, envie no portal e registre o protocolo retornado.')
      }

      const loadedConfig = assertConfigActive(await loadOperationalConfig(
        admin,
        profile.tenant_id,
        convenioId,
        trim(lote.unidade_id),
        'Envio do lote clínico',
      ))
      const config = await applyClinicalTissVersion(admin, profile.tenant_id, convenioId, loadedConfig, {
        ...body,
        contexto: 'clinica',
        clinica_lote_id: lote.id,
      })
      const xml = trim(lote.xml_enviado)
      if (trim(body?.xml_content) && trim(body.xml_content) !== xml) throw new HttpError(409, 'O XML informado difere do arquivo registrado. Registre e valide antes de enviar.')
      if (!xml || !xml.startsWith('<')) throw new HttpError(400, 'Gere o XML TISS do lote clínico antes de transmitir.')

      const compatibility = assertXmlTissCompatibility(xml, config)
      if (compatibility.version !== assertTissVersion(lote.versao_tiss)) {
        throw new HttpError(409, `O XML está na versão ${compatibility.version}, mas o lote está na versão ${lote.versao_tiss}.`)
      }
      const hasConsolidatedGuides = (guiasEnvio || []).some((guide: any) => Boolean(guide?.campos_tiss?.consolidacaoAutorizacao))
      const xsdValidation = channel.tiss_exigir_validacao_xml || hasConsolidatedGuides
        ? assertTissPayloadBeforeTransport(config, xml)
        : { validated: false, version: compatibility.version, schema: null, source_manifest_sha256: null, root: null }
      if (hasConsolidatedGuides && !xsdValidation.validated) {
        throw new HttpError(409, 'Guia SP/SADT consolidada sem validação XSD oficial. Gere ou registre novamente o XML antes de transmitir.')
      }

      assertClinicalLotRequest(xml, compatibility.version, { lot: trim(lote.numero_lote), ans: operatorAns, guides: (guiasEnvio || []).map((guide: any) => trim(guide.numero_guia_prestador)) })
      const endpoint = endpointFor(config, 'lote_guias')
      const environment = String(config.integration_environment || 'PRODUCTION').toUpperCase()
      if (!ALLOWED_INTEGRATION_ENVIRONMENTS.includes(environment)) throw new HttpError(409,'Ambiente de transmissão inválido.')
      const identityHash = await sha256Hex(JSON.stringify([providerIdentityXml(config),providerContractXml(config).xml]))
      const { data: attempt, error: claimError } = await admin.rpc('clinica_iniciar_transmissao_tiss', {
        p_tenant_id: profile.tenant_id, p_convenio_id: convenioId, p_lote_id: lote.id,
        p_updated_at: lote.updated_at, p_xml: xml, p_hash: await sha256Hex(xml),
        p_guia_ids: (guiasEnvio || []).map((guide: any) => guide.id),
        p_guia_numeros: (guiasEnvio || []).map((guide: any) => trim(guide.numero_guia_prestador)),
        p_user_id: user.id,
      })
      if (claimError || !attempt?.id) throw new HttpError(409, 'Lote indisponível para transmissão. Confira composição, XML, situação e tentativa anterior.')
      const response = await fetchTiss(endpoint, config, xml, {preventRedirect:true})
      const text = await response.text()
      requireSoapSuccessOrFault(response, text)
      if (!response.ok) throw new HttpError(502, 'Falha HTTP; resultado da transmissão precisa de conferência antes de novo envio.')
      const receipt = parseClinicalLotReceipt(text, compatibility.version, { lot: trim(lote.numero_lote), ans: operatorAns, guides: (guiasEnvio || []).map((guide: any) => trim(guide.numero_guia_prestador)) })
      const protocolo = receipt.protocolo
      const queuedReceipt = await persistIncomingXml({ admin, userId: user.id, tenantId: profile.tenant_id, convenioId, requestProtocol: protocolo, expectedType: 'RETORNO_TECNICO_INFORMATIVO', endpoint, httpStatus: response.status, requestedVersion: compatibility.version, xml: text, origem: 'webservice', metadataExtra: { contexto: 'clinica', clinica_lote_id: lote.id, clinica_numero_lote: lote.numero_lote, unidade_id: lote.unidade_id, recibo_lote: true, ambiente:environment, identidade_prestador_sha256:identityHash } })
      if(queuedReceipt.metadata?.ambiente!==environment||queuedReceipt.metadata?.identidade_prestador_sha256!==identityHash||queuedReceipt.metadata?.clinica_lote_id!==lote.id)throw new HttpError(409,'Recibo arquivado com contexto de transmissão divergente; confira antes de confirmar.')
      const loteStatus = 'protocolado'

      const { data: confirmedLot, error: loteError } = await admin.rpc('clinica_confirmar_transmissao_tiss', {
        p_tenant_id: profile.tenant_id, p_convenio_id: convenioId, p_lote_id: lote.id,
        p_tentativa_id: attempt.id, p_receipt_id: queuedReceipt.id, p_receipt_hash: queuedReceipt.hash_sha256,
        p_protocolo: protocolo, p_recibo: receipt, p_user_id: user.id, p_recuperado: false,
      })
      if (loteError || !confirmedLot) throw new HttpError(409, 'Recibo arquivado, mas a confirmação local não foi concluída. Recupere pelo XML do recibo; não reenvie.')

      await logIntegration(admin, profile.tenant_id, convenioId, 'ENVIO_LOTE_GUIAS_CLINICA', endpoint, response.status, response.ok, xml.length, '', configUnitId(config))
      return jsonResponse({
        success: true,
        data: {
          lote_id: lote.id,
          numero_lote: lote.numero_lote,
          protocolo,
          status: loteStatus,
          http_status: response.status,
          enviado: response.ok,
          versao_tiss: compatibility.version,
          schema: compatibility.schema,
          ...unitMetadata(config),
        },
      }, 200, req)
    }


    if (action === 'recuperar_transmissao_clinica') {
      requireRole(profile, ADMIN_ROLES)
      const lote = await requireClinicalLot(admin, profile.tenant_id, convenioId, trim(body?.clinica_lote_id))
      if (unidadeId && unidadeId !== trim(lote.unidade_id)) throw new HttpError(409, 'Unidade incompatível com o lote.')
      const attempt = lote.metadata?.envio_webservice
      if (attempt?.estado !== 'resultado_incerto' || !attempt?.id) throw new HttpError(409, 'Lote não possui tentativa pendente recuperável.')
      const xml = trim(body?.xml_content)
      if (!xml) throw new HttpError(400, 'Importe o XML do recibo de recebimento da operadora.')
      const { data: links, error: linksError } = await admin.from('clinica_lote_guias').select('guia_id').eq('tenant_id',profile.tenant_id).eq('lote_id',lote.id)
      if (linksError) throw linksError
      const ids = (links || []).map((link: any) => link.guia_id)
      if (!ids.length) throw new HttpError(409,'Lote sem guias.')
      const { data: guides, error: guidesError } = await admin.from('clinica_guias_tiss').select('id,numero_guia_prestador').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).in('id',ids)
      if (guidesError) throw guidesError
      if ((guides || []).length !== ids.length) throw new HttpError(409,'Composição do lote divergente.')
      const receipt = parseClinicalLotReceipt(xml,lote.versao_tiss,{ lot:trim(lote.numero_lote),ans:operatorAns,guides:(guides || []).map((g: any)=>trim(g.numero_guia_prestador)) })
      const queued = await persistIncomingXml({ admin,userId:user.id,tenantId:profile.tenant_id,convenioId,requestProtocol:receipt.protocolo,expectedType:'RETORNO_TECNICO_INFORMATIVO',endpoint:'recuperacao_manual_recibo',httpStatus:200,requestedVersion:lote.versao_tiss,xml,origem:'upload_manual',metadataExtra:{contexto:'clinica',clinica_lote_id:lote.id,clinica_numero_lote:lote.numero_lote,unidade_id:lote.unidade_id,recibo_lote:true,recuperacao_manual:true} })
      const { data: confirmed, error: confirmationError } = await admin.rpc('clinica_confirmar_transmissao_tiss',{
        p_tenant_id:profile.tenant_id,p_convenio_id:convenioId,p_lote_id:lote.id,p_tentativa_id:attempt.id,
        p_receipt_id:queued.id,p_receipt_hash:queued.hash_sha256,p_protocolo:receipt.protocolo,p_recibo:receipt,p_user_id:user.id,p_recuperado:true,
      })
      if (confirmationError || !confirmed) throw new HttpError(409,'Recibo preservado, mas não foi possível confirmar a tentativa. Confira o vínculo e o histórico.')
      return jsonResponse({success:true,data:{...confirmed,mensagem_tiss_id:queued.id,alteracao_financeira:false}},200,req)
    }

    if (action === 'importar_retorno_portal_clinica') {
      const loteId = trim(body?.clinica_lote_id)
      const lote = await requireClinicalLot(admin, profile.tenant_id, convenioId, loteId)
      const channel = await loadClinicTransmissionConfig(admin, profile.tenant_id, convenioId)
      if (channel.tiss_modo_envio !== 'portal_xml') {
        throw new HttpError(409, 'Este convênio não está configurado para retorno manual via Portal/XML.')
      }
      if (channel.tiss_importar_retorno_xml === false) {
        throw new HttpError(409, 'A importação de XML de retorno está desativada para este convênio.')
      }

      const xml = trim(body?.xml_content)
      if (!xml || !xml.startsWith('<')) throw new HttpError(400, 'XML de retorno TISS não informado.')

      const detectedVersion = detectTissVersion(xml)
      const returnVersion = assertTissVersion(detectedVersion || lote.versao_tiss)
      if (returnVersion !== assertTissVersion(lote.versao_tiss)) {
        throw new HttpError(409, `O retorno está na versão ${returnVersion}, mas o lote foi enviado na versão ${lote.versao_tiss}.`)
      }

      const conciliacaoId = await resolveClinicalLotConciliation(admin, profile.tenant_id, lote.id)
      const queued = await persistIncomingXml({
        admin,
        userId: user.id,
        tenantId: profile.tenant_id,
        convenioId,
        conciliacaoId,
        requestProtocol: trim(lote.protocolo),
        expectedType: '',
        endpoint: channel.portal_tiss_url || 'portal://manual-upload',
        httpStatus: 200,
        requestedVersion: lote.versao_tiss,
        xml,
        origem: 'portal_xml',
        metadataExtra: {
          contexto: 'clinica',
          clinica_lote_id: lote.id,
          clinica_numero_lote: lote.numero_lote,
          unidade_id: lote.unidade_id || null,
          canal_retorno: 'portal_xml',
        },
      })

      return jsonResponse({
        success: true,
        data: {
          mensagem: queued,
          conciliacao_id: conciliacaoId,
          clinica_lote_id: lote.id,
          numero_lote: lote.numero_lote,
          versao_tiss: returnVersion,
          processamento: queued?.status_processamento || null,
        },
      }, 200, req)
    }

    if (action === 'enviar_lote') {
      const conciliacaoId = trim(body?.conciliacao_id)
      const conciliacao = await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId)
      const config = await configForConciliacao(admin, profile.tenant_id, convenioId, conciliacao, body)
      const xml = trim(body?.xml_content)
      if (!xml || !xml.startsWith('<')) throw new HttpError(400, 'XML TISS do lote não informado.')
      const compatibility = assertXmlTissCompatibility(xml, config)
      const endpoint = endpointFor(config, 'lote_guias')
      const response = await fetchTiss(endpoint, config, xml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      const protocolo = extractXmlTag(text, 'numeroProtocolo') || extractXmlTag(text, 'numeroProtocoloRecebimento')
      await admin.from('conciliacoes').update({ protocolo: protocolo || conciliacao.protocolo || null, status: protocolo ? 'aguardando_processamento' : conciliacao.status, updated_at: nowIso() }).eq('id', conciliacaoId).eq('tenant_id', profile.tenant_id)
      await logIntegration(admin, profile.tenant_id, convenioId, 'ENVIO_LOTE_GUIAS', endpoint, response.status, response.ok, xml.length, '', configUnitId(config))
      return jsonResponse({ success: true, data: { protocolo, http_status: response.status, enviado: response.ok, versao_tiss: compatibility.version, schema: compatibility.schema, validacao_xsd: 'compatibilidade_de_schema', ...unitMetadata(config) } }, 200, req)
    }

    // Read-only preflight for future opt-in protocol monitoring. No operator calls.
    if (action === 'diagnosticar_monitoramento_lote_clinica') {
      requireRole(profile, ADMIN_ROLES)
      const loteId = trim(body?.clinica_lote_id)
      if (!loteId || !unidadeId) throw new HttpError(400, 'Informe lote e unidade.')
      const { data: lote, error: lotError } = await admin.from('clinica_lotes_tiss')
        .select('id,tenant_id,convenio_id,unidade_id,status,numero_lote,versao_tiss,protocolo,resposta_tiss,metadata,updated_at')
        .eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',unidadeId).eq('id',loteId).maybeSingle()
      if(lotError) throw lotError
      if(!lote) throw new HttpError(404,'Lote não encontrado no escopo informado.')
      const result=(codigo:string|null=null)=>jsonResponse({success:true,data:resultadoDiagnosticoMonitoramento(codigo)},200,req)
      const lotCheck=avaliarLoteMonitoramento(lote,{tenant_id:profile.tenant_id,convenio_id:convenioId,unidade_id:unidadeId})
      if(lotCheck)return result(lotCheck)
      try {
        const {data:recibo,error:receiptError}=await admin.from('tiss_mensagens_recebidas')
          .select('id,tenant_id,convenio_id,numero_protocolo,versao_tiss,tipo_mensagem,metadata,storage_path,hash_sha256')
          .eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('id',lote.resposta_tiss.recibo_lote.mensagem_tiss_id).maybeSingle()
        if(receiptError)return result('CONSULTA_INDISPONIVEL')
        const receiptCheck=avaliarReciboMonitoramento(lote,recibo)
        if(receiptCheck)return result(receiptCheck)
        const {data:channel,error:channelError}=await admin.from('clinica_convenio_configuracoes').select('tiss_modo_envio')
          .eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).maybeSingle()
        if(channelError)return result('CONSULTA_INDISPONIVEL')
        let config:any
        try {config=await configForProtocol(admin,profile.tenant_id,convenioId,lote.protocolo,{unidade_id:unidadeId})}
        catch{return result('INTEGRACAO_INATIVA')}
        let endpoint:string,identity:string
        try {identity=await sha256Hex(JSON.stringify([providerIdentityXml(config),providerContractXml(config).xml]))}
        catch{return result('PRESTADOR_DIVERGENTE')}
        try {endpoint=endpointFor(config,'status_protocolo')}
        catch{return result('ENDPOINT_INCOMPATIVEL')}
        const configCheck=avaliarConfiguracaoMonitoramento({lote,recibo,config,canal:channel?.tiss_modo_envio,identidade:identity,endpoint})
        if(configCheck)return result(configCheck)
        if(!TISS_PACKAGED_XSD_VERSIONS.includes(lote.versao_tiss))return result('VERSAO_INDISPONIVEL')
        const {data:links,error:linksError}=await admin.from('clinica_lote_guias').select('guia_id').eq('tenant_id',profile.tenant_id).eq('lote_id',loteId).limit(101)
        const ids=(links||[]).map((r:any)=>r.guia_id)
        if(linksError||ids.length!==lote.resposta_tiss.recibo_lote.quantidade_guias||new Set(ids).size!==ids.length)return result('COMPOSICAO_DIVERGENTE')
        const {data:guides,error:guideError}=await admin.from('clinica_guias_tiss').select('id,numero_guia_prestador')
          .eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',unidadeId).in('id',ids)
        if(guideError||guides?.length!==ids.length)return result('COMPOSICAO_DIVERGENTE')
        try {
          const linked=await resolveClinicalLotConciliation(admin,profile.tenant_id,loteId)
          if(linked) {
            const {data:conc,error:concError}=await admin.from('conciliacoes').select('id').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',unidadeId).eq('protocolo',lote.protocolo).eq('id',linked).maybeSingle()
            if(concError||!conc)return result('COMPOSICAO_DIVERGENTE')
          }
        }catch{return result('COMPOSICAO_DIVERGENTE')}
        try {
          const path=trim(recibo.storage_path)
          if(!path.startsWith(profile.tenant_id+'/')||path.includes('..')||!recibo.hash_sha256)return result('ARQUIVO_INCOMPATIVEL')
          const {data:blob,error:downloadError}=await admin.storage.from('anexos').download(path)
          if(downloadError||!blob||blob.size>25*1024*1024)return result('ARQUIVO_INCOMPATIVEL')
          const xml=await blob.text()
          if(await sha256Hex(xml)!==recibo.hash_sha256)return result('ARQUIVO_INCOMPATIVEL')
          const parsed=parseClinicalLotReceipt(xml,lote.versao_tiss,{lot:lote.numero_lote,ans:operatorAns,guides:(guides||[]).map((g:any)=>trim(g.numero_guia_prestador))})
          if(parsed.protocolo!==lote.protocolo)return result('ARQUIVO_INCOMPATIVEL')
        }catch{return result('ARQUIVO_INCOMPATIVEL')}
        try {
          const request=requestStatusProtocol(config,operatorAns,lote.protocolo)
          if(!assertTissPayloadBeforeTransport(config,request).validated)return result('XSD_INCOMPATIVEL')
        }catch{return result('XSD_INCOMPATIVEL')}
        // Detect an intervening mutation, without taking locks or writing anything.
        const {data:current,error:currentError}=await admin.from('clinica_lotes_tiss').select('id').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('unidade_id',unidadeId).eq('id',loteId).eq('updated_at',lote.updated_at).maybeSingle()
        if(currentError||!current)return result('CONSULTA_INDISPONIVEL')
        return result()
      }catch{return result('CONSULTA_INDISPONIVEL')}
    }

    if (action === 'consultar_status_protocolo') {
      const protocol = trim(body?.numero_protocolo)
      if (!protocol) throw new HttpError(400, 'Protocolo não informado.')
      const clinicaLoteId = trim(body?.clinica_lote_id)
      const clinicaLote = clinicaLoteId
        ? await requireClinicalLot(admin, profile.tenant_id, convenioId, clinicaLoteId)
        : null
      if (trim(body?.contexto) === 'clinica' && !clinicaLote) throw new HttpError(400, 'Selecione o lote clínico.')
      if (clinicaLote && (!trim(clinicaLote.protocolo) || trim(clinicaLote.protocolo) !== protocol)) {
        throw new HttpError(409, 'O protocolo informado não corresponde ao protocolo registrado no lote da Clínica.')
      }

      if (clinicaLote && unidadeId && unidadeId !== trim(clinicaLote.unidade_id)) throw new HttpError(409, 'Unidade incompatível com o lote clínico.')
      let conciliacaoId = trim(body?.conciliacao_id)
      if (clinicaLote) {
        const linked = trim(await resolveClinicalLotConciliation(admin, profile.tenant_id, clinicaLote.id))
        if (conciliacaoId && conciliacaoId !== linked) throw new HttpError(409, 'Conciliação informada não pertence ao lote clínico.')
        conciliacaoId = linked
      }
      if (!conciliacaoId && !clinicaLote) {
        const { data: matches, error: matchError } = await admin
          .from('conciliacoes')
          .select('id')
          .eq('tenant_id', profile.tenant_id)
          .eq('convenio_id', convenioId)
          .eq('protocolo', protocol)
          .limit(2)
        if (matchError) throw matchError
        if ((matches || []).length === 1) conciliacaoId = trim(matches?.[0]?.id)
      }

      let scopedConfig = await configForProtocol(admin, profile.tenant_id, convenioId, protocol, {
        ...body,
        unidade_id: trim(body?.unidade_id) || trim(clinicaLote?.unidade_id),
      })
      if (clinicaLote) {
        const version = assertTissVersion(clinicaLote.versao_tiss)
        if (!TISS_PACKAGED_XSD_VERSIONS.includes(version) || (Array.isArray(scopedConfig.versoes_aceitas) && !scopedConfig.versoes_aceitas.includes(version))) {
          throw new HttpError(409, 'Versão histórica do lote não habilitada na configuração técnica. Confira o endpoint antes de consultar.')
        }
        scopedConfig = { ...scopedConfig, versao_padrao: version }
        const receiptId=trim(clinicaLote.resposta_tiss?.recibo_lote?.mensagem_tiss_id)
        if(receiptId){
          const {data:receiptMessage,error:receiptError}=await admin.from('tiss_mensagens_recebidas').select('metadata,numero_protocolo,versao_tiss').eq('tenant_id',profile.tenant_id).eq('convenio_id',convenioId).eq('id',receiptId).maybeSingle()
          if(receiptError)throw receiptError
          if(!receiptMessage||receiptMessage.numero_protocolo!==protocol||receiptMessage.versao_tiss!==version||receiptMessage.metadata?.clinica_lote_id!==clinicaLote.id)throw new HttpError(409,'Recibo histórico do lote não corresponde ao protocolo consultado.')
          const historical=receiptMessage.metadata
          if(historical?.ambiente&&historical.ambiente!==String(scopedConfig.integration_environment||'PRODUCTION').toUpperCase())throw new HttpError(409,'Ambiente atual difere do envio original do lote.')
          if(historical?.identidade_prestador_sha256&&historical.identidade_prestador_sha256!==await sha256Hex(JSON.stringify([providerIdentityXml(scopedConfig),providerContractXml(scopedConfig).xml])))throw new HttpError(409,'Identidade do prestador difere do envio original do lote.')
        }
      }
      const endpoint = endpointFor(scopedConfig, 'status_protocolo')
      const requestXml = requestStatusProtocol(scopedConfig, operatorAns, protocol)
      if(clinicaLote&&!assertTissPayloadBeforeTransport(scopedConfig,requestXml).validated)throw new HttpError(422,'Consulta de protocolo sem validação XSD histórica.')
      const response = await fetchTiss(endpoint, scopedConfig, requestXml, clinicaLote ? {preventRedirect:true} : {})
      const text = await response.text()
      requireSoapSuccessOrFault(response, text)

      if (clinicaLote && !response.ok) throw new HttpError(502, 'Falha HTTP da operadora; situação do lote preservada.')
      const parsed = clinicaLote ? parseClinicalProtocol(text, scopedConfig.versao_padrao, { protocol, lot: trim(clinicaLote.numero_lote), ans: operatorAns }) : null
      const status = parsed?.situacao || extractXmlTag(text, 'statusProtocolo') || extractXmlTag(text, 'situacaoProtocolo')
      const numeroLote = parsed?.numero_lote || extractXmlTag(text, 'numeroLote')
      const valorProcessado = parsed ? parsed.valor_processado : extractXmlTag(text, 'valorProcessado')
      const valorGlosa = parsed ? parsed.valor_glosa : extractXmlTag(text, 'valorGlosa')
      const valorLiberado = parsed ? parsed.valor_liberado : extractXmlTag(text, 'valorLiberado')

      const queued = await persistIncomingXml({
        admin,
        userId: user.id,
        tenantId: profile.tenant_id,
        convenioId,
        conciliacaoId: conciliacaoId || null,
        requestProtocol: protocol,
        expectedType: 'STATUS_PROTOCOLO',
        endpoint,
        httpStatus: response.status,
        requestedVersion: scopedConfig.versao_padrao,
        xml: text,
        origem: 'webservice',
        metadataExtra: {
          contexto: clinicaLote ? 'clinica' : 'conciliacao',
          clinica_lote_id: clinicaLote?.id || null,
          clinica_numero_lote: clinicaLote?.numero_lote || null,
          unidade_id: trim(clinicaLote?.unidade_id) || configUnitId(scopedConfig) || null,
          consulta_status_manual: true,
        },
      })

      if (clinicaLote) {
        if (queued.convenio_id !== convenioId || queued.tipo_mensagem !== 'STATUS_PROTOCOLO' || (queued.metadata?.clinica_lote_id && queued.metadata.clinica_lote_id !== clinicaLote.id) || (queued.conciliacao_id && queued.conciliacao_id !== conciliacaoId)) throw new HttpError(409,'Retorno arquivado em outro contexto. Nenhum status local foi alterado.')
        const statusSnapshot = {
          protocolo: protocol,
          situacao: status || null,
          situacao_label: parsed?.situacao_label || null,
          terminal: parsed?.terminal === true,
          validado_xsd: parsed?.validado_xsd === true,
          alteracao_financeira: false,
          numero_lote: numeroLote || clinicaLote.numero_lote || null,
          valor_processado: valorProcessado || null,
          valor_glosa: valorGlosa || null,
          valor_liberado: valorLiberado || null,
          consultado_em: nowIso(),
          mensagem_tiss_id: queued?.id || null,
          processamento: queued?.status_processamento || null,
        }
        const { data: updatedSnapshot, error: clinicStatusError } = await admin
          .from('clinica_lotes_tiss')
          .update({
            resposta_tiss: {
              ...(clinicaLote.resposta_tiss || {}),
              status_protocolo: statusSnapshot,
            },
            updated_at: nowIso(),
          })
          .eq('id', clinicaLote.id)
          .eq('tenant_id', profile.tenant_id)
          .eq('updated_at', clinicaLote.updated_at)
          .select('id').maybeSingle()
        if (clinicStatusError) throw clinicStatusError
        if (!updatedSnapshot) throw new HttpError(409, 'Retorno preservado na caixa TISS; lote atualizado simultaneamente. Atualize a tela e consulte novamente.')
      }

      await logIntegration(admin, profile.tenant_id, convenioId, 'STATUS_PROTOCOLO', endpoint, response.status, response.ok, requestXml.length, '', configUnitId(scopedConfig))
      return jsonResponse({
        success: true,
        data: {
          protocolo: protocol,
          situacao: status,
          situacao_label: parsed?.situacao_label || null,
          alteracao_financeira: false,
          numero_lote: numeroLote || null,
          valor_processado: valorProcessado || null,
          valor_glosa: valorGlosa || null,
          valor_liberado: valorLiberado || null,
          mensagem_tiss_id: queued?.id || null,
          processamento: queued?.status_processamento || null,
          conciliacao_id: conciliacaoId || null,
          http_status: response.status,
          ...unitMetadata(scopedConfig),
        },
      }, 200, req)
    }

    if (action === 'consultar_status_autorizacao') {
      const guideNumber = trim(body?.numero_guia_prestador)
      if (!guideNumber) throw new HttpError(400, 'Número da guia do prestador não informado.')
      const guide = await resolveGuide(admin, profile.tenant_id, convenioId, guideNumber, unidadeId, trim(body?.clinica_guia_id))
      const clinical = trim(body?.contexto) === 'clinica' || Boolean(trim(body?.clinica_guia_id))
      if (clinical && guide?._origem_guia !== 'clinica') throw new HttpError(400, 'Selecione a guia clínica para consultar a autorização.')
      if (clinical && trim(body?.numero_carteira) && trim(body?.numero_carteira) !== trim(guide?.numero_carteira)) throw new HttpError(409, 'Carteira incompatível com a guia.')
      const guideUnitId = trim(guide?.unidade_id) || unidadeId
      const loadedConfig = assertConfigActive(await loadOperationalConfig(admin, profile.tenant_id, convenioId, guideUnitId, 'Consulta de autorização'))
      const baseConfig = await applyClinicalTissVersion(admin, profile.tenant_id, convenioId, loadedConfig, body)
      const scopedConfig = trim(body?.codigo_prestador_operadora) || trim(body?.escopo_prestador)
        ? configForInput(baseConfig, body)
        : (trim(guide?.codigo_prestador_operadora) ? withProviderCode(baseConfig, guide.codigo_prestador_operadora) : baseConfig)
      const requestXml = requestStatusAuthorization(scopedConfig, operatorAns, {
        numero_guia_prestador: guideNumber,
        numero_carteira: clinical ? guide?.numero_carteira : (trim(body?.numero_carteira) || guide?.numero_carteira),
        atendimento_rn: trim(body?.atendimento_rn) || guide?.atendimento_rn || 'N',
        nome_beneficiario: trim(body?.nome_beneficiario) || guide?.nome_beneficiario,
      })
      const endpoint = endpointFor(scopedConfig, 'status_autorizacao')
      const response = await fetchTiss(endpoint, scopedConfig, requestXml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      if (clinical && !response.ok) throw new HttpError(502, 'Falha HTTP da operadora; autorização preservada.')
      const parsed = clinical ? parseClinicalAuthorization(text, scopedConfig.versao_padrao, { guide: guideNumber, card: trim(guide?.numero_carteira), ans: operatorAns }) : null
      const data = {
        numero_guia_prestador: guideNumber,
        numero_guia_operadora: extractXmlTag(text, 'numeroGuiaOperadora'),
        situacao: extractXmlTag(text, 'situacaoAutorizacao') || extractXmlTag(text, 'statusAutorizacao') || extractXmlTag(text, 'statusSolicitacao'),
        senha: extractXmlTag(text, 'senha'), validade_senha: extractXmlTag(text, 'dataValidadeSenha'),
        codigo_glosa: extractXmlTag(text, 'codigoGlosa'), descricao_glosa: extractXmlTag(text, 'descricaoGlosa'), http_status: response.status,
        ...unitMetadata(scopedConfig),
        versao_tiss: scopedConfig.versao_padrao || null,
        ...(parsed || {}),
      }
      await logIntegration(admin, profile.tenant_id, convenioId, 'STATUS_AUTORIZACAO', endpoint, response.status, response.ok, requestXml.length, '', configUnitId(scopedConfig))
      // Preserve the linked authorization, guide status, item balances and all previous XML fields.
      // Only the last verified observation is written to the guide's existing response JSON.
      let snapshotPersisted = false
      let observedAt: string | null = null
      if (clinical && parsed) {
        const { data: current, error: currentError } = await admin.from('clinica_guias_tiss')
          .select('id,numero_guia_prestador,beneficiario_id,unidade_id,resposta_tiss,updated_at')
          .eq('tenant_id', profile.tenant_id).eq('convenio_id', convenioId).eq('id', guide.id).maybeSingle()
        if (currentError) throw currentError
        if (current && trim(current.numero_guia_prestador) === guideNumber
          && current.beneficiario_id === guide.beneficiario_id && current.unidade_id === guide.unidade_id) {
          observedAt = nowIso()
          const { data: updated, error: updateError } = await admin.from('clinica_guias_tiss')
            .update({ resposta_tiss: { ...(current.resposta_tiss || {}), consulta_autorizacao: { ...parsed, versao_tiss: scopedConfig.versao_padrao, consultado_em: observedAt, consultado_por: user.id } }, updated_at: observedAt })
            .eq('tenant_id', profile.tenant_id).eq('convenio_id', convenioId).eq('id', guide.id)
            .eq('updated_at', current.updated_at).select('id').maybeSingle()
          if (updateError) throw updateError
          snapshotPersisted = Boolean(updated)
        }
      }
      return jsonResponse({ success: true, data: { ...data, consulta_registrada: snapshotPersisted, consultado_em: snapshotPersisted ? observedAt : null } }, 200, req)
    }

    if (action === 'verificar_elegibilidade') {
      const clinical = trim(body?.contexto) === 'clinica' || Boolean(trim(body?.clinica_beneficiario_id))
      if (clinical) {
        const beneficiaryId = trim(body?.clinica_beneficiario_id)
        if (!beneficiaryId) throw new HttpError(400, 'Selecione o beneficiário clínico.')
        const { data: beneficiary, error } = await admin.from('clinica_beneficiarios')
          .select('id,numero_carteira,unidade_id,ativo,validade_carteira').eq('tenant_id', profile.tenant_id).eq('convenio_id', convenioId).eq('id', beneficiaryId).maybeSingle()
        if (error) throw error
        if (!beneficiary || beneficiary.ativo === false) throw new HttpError(404, 'Beneficiário ativo não encontrado no convênio.')
        if (trim(beneficiary.numero_carteira) !== trim(body?.numero_carteira)) throw new HttpError(409, 'Carteira incompatível com o beneficiário.')
        if (beneficiary.unidade_id && unidadeId !== trim(beneficiary.unidade_id)) throw new HttpError(409, 'Unidade incompatível com o beneficiário.')
      }
      const loadedConfig = assertConfigActive(await loadOperationalConfig(admin, profile.tenant_id, convenioId, unidadeId, 'Verificação de elegibilidade'))
      const baseConfig = await applyClinicalTissVersion(admin, profile.tenant_id, convenioId, loadedConfig, body)
      const scopedConfig = configForInput(baseConfig, body)
      const requestXml = requestEligibility(scopedConfig, operatorAns, body)
      const endpoint = endpointFor(scopedConfig, 'elegibilidade')
      const response = await fetchTiss(endpoint, scopedConfig, requestXml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      if (clinical) {
        if (!response.ok) throw new HttpError(502, 'Falha HTTP da operadora; elegibilidade preservada.')
        const parsed = parseClinicalEligibility(text, scopedConfig.versao_padrao, { card: trim(body?.numero_carteira), ans: operatorAns })
        await logIntegration(admin, profile.tenant_id, convenioId, 'VERIFICA_ELEGIBILIDADE', endpoint, response.status, response.ok, requestXml.length, '', configUnitId(scopedConfig))
        return jsonResponse({ success: true, data: { ...parsed, http_status: response.status, ...unitMetadata(scopedConfig) } }, 200, req)
      }
      const resposta = extractXmlTag(text, 'respostaSolicitacao') || extractXmlTag(text, 'situacaoElegibilidade') || extractXmlTag(text, 'elegibilidade')
      const negativa = extractXmlTag(text, 'descricaoGlosa') || extractXmlTag(text, 'motivoNegativa')
      if (!/^(1|0|S|N|SIM|NAO|NÃO|ELEGIVEL|ELEGÍVEL|AUTORIZADO|INELEGIVEL|INELEGÍVEL|NAO AUTORIZADO|NÃO AUTORIZADO)$/i.test(resposta)) {
        throw new HttpError(422, 'Retorno de elegibilidade sem resposta conclusiva. A situação cadastral não foi alterada.')
      }
      await logIntegration(admin, profile.tenant_id, convenioId, 'VERIFICA_ELEGIBILIDADE', endpoint, response.status, response.ok, requestXml.length, '', configUnitId(scopedConfig))
      return jsonResponse({ success: true, data: { numero_carteira: trim(body?.numero_carteira), resposta, elegivel: /^(1|S|SIM|ELEGIVEL|ELEGÍVEL|AUTORIZADO)$/i.test(resposta), motivo_negativa: negativa, codigo_glosa: extractXmlTag(text, 'codigoGlosa'), validade_carteira: extractXmlTag(text, 'validadeCarteira'), http_status: response.status, ...unitMetadata(scopedConfig) } }, 200, req)
    }

    // Geração para portal: usa a mesma evidência do Web Service, mas nunca
    // inclui login/senha nem chama endpoint da operadora.
    if (action === 'gerar_xml_recurso_glosa') {
      const conciliacaoId = trim(body?.conciliacao_id)
      const conciliacao = await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId)
      const loaded = await loadResourceGlosaInput({
        admin, tenantId: profile.tenant_id, convenioId, conciliation: conciliacao,
        resourceIds: body?.recurso_ids, operatorName: convenio.nome,
      })
      let config: any = null
      try {
        config = await loadConfig(admin, profile.tenant_id, convenioId, trim(conciliacao.unidade_id))
      } catch (error: any) {
        if (error?.status !== 404) throw error
      }
      const version = assertTissVersion(config?.versao_padrao || (loaded.sourceVersions.length === 1 ? loaded.sourceVersions[0] : ''))
      let providerCode = trim(loaded.providerCode || config?.codigo_prestador_operadora)
      if (!providerCode && conciliacao.unidade_id) {
        const { data: unit, error: unitError } = await admin.from('convenios_unidades').select('codigo_prestador')
          .eq('convenio_id', convenioId).eq('unidade_id', conciliacao.unidade_id).maybeSingle()
        if (unitError) throw unitError
        providerCode = trim(unit?.codigo_prestador)
      }
      if (!providerCode) throw new HttpError(422, 'Código do prestador na operadora não localizado para esta conciliação.')
      const generated = buildResourceGlosaRequest({
        versao_padrao: version, codigo_prestador_operadora: providerCode, auth_type: 'CERTIFICATE',
        nome_prestador: config?.nome_prestador,
      }, operatorAns, loaded.input, 'portal')
      const validation = assertTissPayloadBeforeTransport({ versao_padrao: version }, generated.xml)
      if (!validation.validated || String(validation.root).split(':').pop() !== 'mensagemTISS') {
        throw new HttpError(422, 'O XML do recurso para portal não foi validado no XSD oficial.')
      }
      return jsonResponse({ success: true, data: { ...generated, validacao_xsd: validation, transmitido: false } }, 200, req)
    }

    if (action === 'enviar_recurso_glosa') {
      const conciliacaoId = trim(body?.conciliacao_id)
      const conciliacao = await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId)
      const baseConfig = await configForConciliacao(admin, profile.tenant_id, convenioId, conciliacao, body)
      const requestedVersion = assertTissVersion(baseConfig.versao_padrao || TISS_DEFAULT_VERSION)
      const resourceIds = Array.isArray(body?.recurso_ids)
        ? [...new Set(body.recurso_ids.map(trim).filter(Boolean))]
        : []

      let xml = ''
      let xmlVersion = requestedVersion
      let scopedConfig = baseConfig
      let generated: any = null

      if (resourceIds.length) {
        const loaded = await loadResourceGlosaInput({
          admin,
          tenantId: profile.tenant_id,
          convenioId,
          conciliation: conciliacao,
          resourceIds,
          operatorName: convenio.nome,
        })
        if (loaded.providerCode) scopedConfig = withProviderCode(baseConfig, loaded.providerCode)
        generated = buildResourceGlosaRequest(scopedConfig, operatorAns, loaded.input)
        xml = generated.xml
        xmlVersion = generated.versao_tiss
      } else {
        xml = trim(body?.xml_content)
        if (!xml || !xml.startsWith('<')) throw new HttpError(400, 'Informe recurso_ids para geração segura ou XML TISS legado do recurso de glosa.')
        xmlVersion = detectTissVersion(xml) || requestedVersion
        assertTissVersion(xmlVersion)
      }

      if (Array.isArray(scopedConfig.versoes_aceitas) && !scopedConfig.versoes_aceitas.includes(xmlVersion)) {
        throw new HttpError(400, `A operadora não está configurada para aceitar TISS ${xmlVersion}.`)
      }
      const validation = assertTissPayloadBeforeTransport({ versao_padrao: xmlVersion }, xml)
      if (!validation.validated || !['mensagemTISS', 'loteRecursoGlosaWS'].includes(String(validation.root).split(':').pop() || '') || extractXmlTag(xml, 'tipoTransacao') !== 'RECURSO_GLOSA') {
        throw new HttpError(422, 'O XML informado não é um recurso de glosa válido no XSD oficial.')
      }
      const endpoint = endpointFor(scopedConfig, 'recurso_glosa')
      const response = await fetchTiss(endpoint, scopedConfig, xml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      const protocol = extractXmlTag(text, 'numeroProtocolo') || extractXmlTag(text, 'numeroProtocoloRecebimento') || extractXmlTag(text, 'numeroProtocoloRecurso')
      await updateResourceProtocol(admin, profile.tenant_id, conciliacaoId, protocol, resourceIds)
      await logIntegration(admin, profile.tenant_id, convenioId, 'ENVIO_RECURSO_GLOSA', endpoint, response.status, response.ok, xml.length, '', configUnitId(scopedConfig))
      return jsonResponse({
        success: true,
        data: {
          protocolo: protocol,
          enviado: response.ok,
          http_status: response.status,
          versao_tiss: xmlVersion,
          modo_geracao: resourceIds.length ? 'server' : 'legacy_xml',
          protocolo_persistido: Boolean(protocol && resourceIds.length),
          lote_recurso: generated?.numero_lote_recurso || null,
          lote_cobranca_origem: generated?.numero_lote_cobranca_origem || null,
          recursos_enviados: resourceIds.length,
          ...unitMetadata(scopedConfig),
        },
      }, 200, req)
    }

    if (action === 'consultar_status_recurso') {
      const protocol = trim(body?.numero_protocolo)
      if (!protocol) throw new HttpError(400, 'Protocolo do recurso não informado.')
      const conciliacaoId = trim(body?.conciliacao_id) || null
      const conciliacao = conciliacaoId ? await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId) : null
      const scopedConfig = conciliacao
        ? await configForConciliacao(admin, profile.tenant_id, convenioId, conciliacao, body)
        : await configForProtocol(admin, profile.tenant_id, convenioId, protocol, body)
      const requestedVersion = assertTissVersion(scopedConfig.versao_padrao || TISS_DEFAULT_VERSION)
      const endpoint = endpointFor(scopedConfig, 'status_recurso_glosa')
      const requestXml = requestStatusResource(scopedConfig, operatorAns, protocol)
      const response = await fetchTiss(endpoint, scopedConfig, requestXml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      const queued = await persistIncomingXml({
        admin, userId: user.id, tenantId: profile.tenant_id, convenioId, conciliacaoId,
        requestProtocol: protocol, expectedType: 'STATUS_RECURSO_GLOSA', endpoint,
        httpStatus: response.status, requestedVersion, xml: text,
        metadataExtra: unitMetadata(scopedConfig),
      })
      const status = extractXmlTag(text, 'situacaoRecurso') || extractXmlTag(text, 'statusProtocolo') || extractXmlTag(text, 'situacaoProtocoloRecurso')
      await logIntegration(admin, profile.tenant_id, convenioId, 'STATUS_RECURSO_GLOSA', endpoint, response.status, response.ok, requestXml.length, '', configUnitId(scopedConfig))
      return jsonResponse({ success: true, data: { protocolo: protocol, status, http_status: response.status, mensagem_recebida: queued, ...unitMetadata(scopedConfig) } }, 200, req)
    }

    if (action === 'solicitar_demonstrativo_retorno') {
      const conciliacaoId = trim(body?.conciliacao_id) || null
      const conciliacao = conciliacaoId ? await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId) : null
      const scopedConfig = conciliacao
        ? await configForConciliacao(admin, profile.tenant_id, convenioId, conciliacao, body)
        : configForInput(assertConfigActive(await loadOperationalConfig(admin, profile.tenant_id, convenioId, unidadeId, 'Solicitação de demonstrativo')), body)
      const requestedVersion = assertTissVersion(scopedConfig.versao_padrao || TISS_DEFAULT_VERSION)
      const request = requestDemonstrative(scopedConfig, operatorAns, body)
      const endpoint = endpointFor(scopedConfig, 'solicitacao_demonstrativo')
      const response = await fetchTiss(endpoint, scopedConfig, request.xml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      const testMode = body?.modo_teste === true
      const queued = await persistIncomingXml({
        admin,
        userId: user.id,
        tenantId: profile.tenant_id,
        convenioId,
        conciliacaoId,
        requestProtocol: request.requestProtocol,
        expectedType: request.expectedType,
        endpoint,
        httpStatus: response.status,
        requestedVersion,
        xml: text,
        metadataExtra: {
          ...unitMetadata(scopedConfig),
          ...(testMode ? {
            registro_teste: true,
            modo_teste: true,
            origem_teste: 'consulta_manual_segura',
          } : {}),
        },
      })
      await logIntegration(admin, profile.tenant_id, convenioId, 'SOLIC_DEMONSTRATIVO_RETORNO', endpoint, response.status, response.ok, request.xml.length, '', configUnitId(scopedConfig))
      return jsonResponse({ success: true, data: { http_status: response.status, mensagem_recebida: queued, modo_teste: testMode, ...unitMetadata(scopedConfig) } }, 200, req)
    }

    throw new HttpError(400, `Ação desconhecida: ${action}`)
  } catch (error) {
    return errorResponse(error, req)
  }
})
