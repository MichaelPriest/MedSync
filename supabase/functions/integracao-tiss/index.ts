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
  detectTissVersion,
  extractXmlTag,
  resolveProviderCodeByScope,
  TISS_DEFAULT_VERSION,
  TISS_SUPPORTED_VERSIONS,
  withProviderCode,
} from '../_shared/tiss.ts'
import { endpointFor, fetchTiss, assertHttpsOrRelative } from '../_shared/tissTransport.ts'
import {
  requestDemonstrative,
  requestEligibility,
  requestStatusAuthorization,
  requestStatusProtocol,
  requestStatusResource,
} from '../_shared/tissRequests.ts'
import { persistIncomingXml } from '../_shared/tissQueue.ts'
import { resolveSharedIntegrationCredentials } from '../_shared/tissCredentials.ts'
import { buildResourceGlosaRequest } from '../_shared/tissResourceRequest.ts'
import { loadResourceGlosaInput } from '../_shared/tissResourceData.ts'

const ADMIN_ROLES = ['admin_grupo']
const ALLOWED_AUTH_TYPES = ['BASIC', 'API_KEY', 'NONE', 'CERTIFICATE', 'OAUTH2']
const ALLOWED_BASIC_AUTH_MODES = ['HTTP_BASIC', 'TISS_HEADER', 'BOTH']
const ALLOWED_DEMO_TYPES = ['ANALISE_CONTA', 'PAGAMENTO', 'PAGAMENTO_ODONTOLOGICO', 'RETORNO_RECURSO_GLOSA']
const nowIso = () => new Date().toISOString()
const trim = (value: unknown) => String(value ?? '').trim()
const digits = (value: unknown) => String(value || '').replace(/\D/g, '')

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

async function loadConfig(admin: any, tenantId: string, convenioId: string) {
  await loadConvenio(admin, tenantId, convenioId)
  const { data, error } = await admin.from('convenios_integracao').select('*').eq('convenio_id', convenioId).maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Integração TISS ainda não configurada para este convênio.')
  return resolveSharedIntegrationCredentials(admin, data)
}

const sanitizeConfig = (config: any) => ({
  id: config.id,
  convenio_id: config.convenio_id,
  url_base: config.url_base || '',
  url_lote_guias: config.url_lote_guias || '',
  url_status_protocolo: config.url_status_protocolo || '',
  url_status_autorizacao: config.url_status_autorizacao || '',
  url_verifica_elegibilidade: config.url_verifica_elegibilidade || '',
  url_recurso_glosa: config.url_recurso_glosa || '',
  url_solicitacao_demonstrativo: config.url_solicitacao_demonstrativo || '',
  url_status_recurso_glosa: config.url_status_recurso_glosa || '',
  auth_type: config.auth_type || 'NONE',
  basic_auth_mode: config.basic_auth_mode || 'HTTP_BASIC',
  login: '',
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

async function saveConfig(admin: any, tenantId: string, convenioId: string, input: any) {
  await loadConvenio(admin, tenantId, convenioId)
  const version = assertTissVersion(input?.versao_padrao || TISS_DEFAULT_VERSION)
  const authType = String(input?.auth_type || 'NONE').toUpperCase()
  if (!ALLOWED_AUTH_TYPES.includes(authType)) throw new HttpError(400, 'Tipo de autenticação inválido.')
  const basicAuthMode = String(input?.basic_auth_mode || 'HTTP_BASIC').toUpperCase()
  if (!ALLOWED_BASIC_AUTH_MODES.includes(basicAuthMode)) throw new HttpError(400, 'Modo de autenticação Basic inválido.')
  const accepted = Array.isArray(input?.versoes_aceitas) ? input.versoes_aceitas.map(assertTissVersion) : [...TISS_SUPPORTED_VERSIONS]
  const demoTypes = Array.isArray(input?.tipos_demonstrativos)
    ? input.tipos_demonstrativos.filter((item: unknown) => ALLOWED_DEMO_TYPES.includes(String(item)))
    : [...ALLOWED_DEMO_TYPES]
  if (!demoTypes.length) throw new HttpError(400, 'Selecione ao menos um tipo de demonstrativo.')
  const paymentType = trim(input?.tipo_demonstrativo_pagamento_auto)
  if (paymentType && !['1', '3'].includes(paymentType)) {
    throw new HttpError(400, 'Tipo automático de demonstrativo inválido. Use 1 (pagamento) ou 3 (pagamento odontológico), conforme Tabela 53 ANS.')
  }
  if (
    Boolean(input?.sincronizacao_automatica) &&
    (demoTypes.includes('PAGAMENTO') || demoTypes.includes('PAGAMENTO_ODONTOLOGICO')) &&
    !paymentType
  ) {
    throw new HttpError(400, 'Para sincronização automática de pagamento, informe o tipo de demonstrativo aceito pela operadora.')
  }

  const { data: existing, error: existingError } = await admin.from('convenios_integracao').select('*').eq('convenio_id', convenioId).maybeSingle()
  if (existingError) throw existingError
  const existingResolved = existing ? await resolveSharedIntegrationCredentials(admin, existing) : existing
  const providerCodes = sanitizeProviderCodes(input?.prestador_codigos)

  const payload: Record<string, unknown> = {
    convenio_id: convenioId,
    url_base: assertHttpsOrRelative(input?.url_base, 'URL base'),
    url_lote_guias: assertHttpsOrRelative(input?.url_lote_guias, 'Endpoint de lote de guias'),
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
    versao_padrao: version,
    versoes_aceitas: [...new Set(accepted)],
    timeout_segundos: Math.min(180, Math.max(5, Number(input?.timeout_segundos || 60))),
    ativo: input?.ativo !== false,
    sincronizacao_automatica: Boolean(input?.sincronizacao_automatica),
    intervalo_sincronizacao_minutos: Math.min(1440, Math.max(15, Number(input?.intervalo_sincronizacao_minutos || 60))),
    tipos_demonstrativos: demoTypes,
    tipo_demonstrativo_pagamento_auto: paymentType,
    updated_at: nowIso(),
  }
  if (providerCodes) payload.prestador_codigos = providerCodes
  if (trim(input?.login)) payload.login = trim(input.login)
  if (input?.senha) payload.senha = String(input.senha)
  if (input?.api_key) payload.api_key = String(input.api_key)
  if (input?.certificado_base64) payload.certificado_base64 = String(input.certificado_base64).replace(/^data:[^,]+,/, '').replace(/\s+/g, '')
  if (input?.certificado_senha) payload.certificado_senha = String(input.certificado_senha)
  if (input?.oauth_client_secret) payload.oauth_client_secret = String(input.oauth_client_secret)

  if (authType === 'BASIC' && (!(trim(input?.login) || trim(existingResolved?.login)) || (!input?.senha && !existingResolved?.senha))) throw new HttpError(400, 'Informe login e senha para Basic Authentication.')
  if (authType === 'API_KEY' && (!input?.api_key && !existingResolved?.api_key)) throw new HttpError(400, 'Informe a API Key.')
  if (authType === 'CERTIFICATE' && (!input?.certificado_base64 && !existingResolved?.certificado_base64)) throw new HttpError(400, 'Informe o certificado digital PFX/P12 ou PEM.')
  if (authType === 'OAUTH2') {
    if (!payload.oauth_token_url || !payload.oauth_client_id || (!input?.oauth_client_secret && !existingResolved?.oauth_client_secret)) {
      throw new HttpError(400, 'Informe token endpoint, Client ID e Client Secret OAuth2.')
    }
  }

  const query = existing ? admin.from('convenios_integracao').update(payload).eq('id', existing.id) : admin.from('convenios_integracao').insert(payload)
  const { data, error } = await query.select('*').single()
  if (error) throw error
  return sanitizeConfig(await resolveSharedIntegrationCredentials(admin, data))
}

async function requireConciliacao(admin: any, tenantId: string, conciliacaoId: string, convenioId: string) {
  if (!conciliacaoId) throw new HttpError(400, 'Conciliação não informada.')
  const { data, error } = await admin.from('conciliacoes')
    .select('id, tenant_id, convenio_id, numero_lote, protocolo, status, metadata, codigo_prestador_operadora')
    .eq('id', conciliacaoId).eq('tenant_id', tenantId).eq('convenio_id', convenioId).maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Conciliação não encontrada para este convênio/tenant.')
  return data
}

async function resolveGuide(admin: any, tenantId: string, convenioId: string, number: string) {
  const { data, error } = await admin.from('guias_tiss')
    .select('id, numero_guia_prestador, numero_guia_operadora, numero_carteira, atendimento_rn, nome_beneficiario, data_inicio_fat, created_at, codigo_prestador_operadora')
    .eq('tenant_id', tenantId).eq('convenio_id', convenioId).eq('numero_guia_prestador', number)
    .order('created_at', { ascending: false }).limit(1).maybeSingle()
  if (error) throw error
  return data || null
}

const configForInput = (config: any, input: any) => {
  const explicit = trim(input?.codigo_prestador_operadora)
  if (explicit) return withProviderCode(config, explicit)
  const scope = trim(input?.escopo_prestador)
  if (scope) return withProviderCode(config, resolveProviderCodeByScope(config, scope))
  return config
}

const configForConciliacao = (config: any, conciliacao: any, input: any) => {
  if (trim(input?.codigo_prestador_operadora) || trim(input?.escopo_prestador)) return configForInput(config, input)
  const code = trim(conciliacao?.codigo_prestador_operadora)
  return code ? withProviderCode(config, code) : config
}

async function configForProtocol(admin: any, config: any, tenantId: string, convenioId: string, protocol: string, input: any) {
  if (trim(input?.codigo_prestador_operadora) || trim(input?.escopo_prestador)) return configForInput(config, input)
  const { data, error } = await admin.from('conciliacoes')
    .select('codigo_prestador_operadora, updated_at')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('protocolo', protocol)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  const code = trim(data?.codigo_prestador_operadora)
  return code ? withProviderCode(config, code) : config
}

async function logIntegration(admin: any, tenantId: string, convenioId: string, type: string, endpoint: string, status: number, success: boolean, requestBytes: number, errorMessage = '') {
  const { error } = await admin.from('integracao_logs').insert({
    convenio_id: convenioId, tipo: type, endpoint,
    request_body: JSON.stringify({ bytes: requestBytes, tenant_id: tenantId }), response_body: '',
    status_code: status, success, error_message: errorMessage || null, created_at: nowIso(),
  })
  if (error) console.warn('Falha ao gravar log sanitizado:', error.message)
}

const requireSoapSuccessOrFault = (response: Response, text: string) => {
  const isSoap = /<[^>]*(Envelope|Fault|mensagemTISS|demonstrativo|situacao|protocolo|elegibilidade|autorizacao)[^>]*>/i.test(text)
  if (!response.ok && !isSoap) throw new HttpError(502, `Operadora respondeu HTTP ${response.status} sem mensagem SOAP/TISS reconhecível.`)
  return isSoap
}

async function updateResourceProtocol(admin: any, tenantId: string, conciliacaoId: string, protocol: string, resourceIds: string[] = []) {
  // Nunca aplicar protocolo em massa por conciliação. Somente o fluxo novo,
  // que envia IDs explícitos e validados, pode persistir o protocolo recebido.
  // O fallback legado por XML continua aceito para transporte, mas sem mutação
  // automática porque não existe identidade confiável dos recursos enviados.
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
    const convenio = await loadConvenio(admin, profile.tenant_id, convenioId)
    const operatorAns = digits(convenio.registro_ans || convenio.codigo_ans)

    if (action === 'obter_configuracao') {
      requireRole(profile, ADMIN_ROLES)
      return jsonResponse({ success: true, data: sanitizeConfig(await loadConfig(admin, profile.tenant_id, convenioId)) }, 200, req)
    }
    if (action === 'salvar_configuracao') {
      requireRole(profile, ADMIN_ROLES)
      return jsonResponse({ success: true, data: await saveConfig(admin, profile.tenant_id, convenioId, body?.config || {}) }, 200, req)
    }
    if (action === 'reprocessar_mensagem_tiss') return jsonResponse({ success: true, data: await reprocessMessage(admin, profile, user.id, convenioId, trim(body?.mensagem_id)) }, 200, req)
    if (action === 'ignorar_mensagem_tiss') return jsonResponse({ success: true, data: await ignoreMessage(admin, profile, user.id, convenioId, trim(body?.mensagem_id)) }, 200, req)
    if (action === 'capacidades') return jsonResponse({ success: true, data: { versoes: TISS_SUPPORTED_VERSIONS, oauth2: true, mtls: true, status_autorizacao: true, elegibilidade: true, recurso_glosa: true, pagamento_odontologico: true, sincronizacao_automatica: true, multiplos_codigos_prestador: true } }, 200, req)
    if (action === 'obter_parametros_tiss') {
      const publicConfig = await loadConfig(admin, profile.tenant_id, convenioId)
      return jsonResponse({ success: true, data: { versao_padrao: publicConfig.versao_padrao || TISS_DEFAULT_VERSION, versoes_aceitas: publicConfig.versoes_aceitas || TISS_SUPPORTED_VERSIONS, ativo: publicConfig.ativo !== false, prestador_codigos: configuredProviderCodes(publicConfig) } }, 200, req)
    }

    const config = await loadConfig(admin, profile.tenant_id, convenioId)
    if (config.ativo === false) throw new HttpError(409, 'Integração TISS está desativada para este convênio.')
    const requestedVersion = assertTissVersion(config.versao_padrao || TISS_DEFAULT_VERSION)

    if (action === 'testar_conexao') {
      requireRole(profile, ADMIN_ROLES)
      const mappings = configuredProviderCodes(config)
      const testConfigs = mappings.length > 1 ? mappings.map((item) => withProviderCode(config, item.codigo)) : [configForInput(config, body)]
      const resultados = []
      for (const scopedConfig of testConfigs) {
        const endpoint = endpointFor(scopedConfig, 'status_protocolo')
        const protocol = `9${Date.now()}${resultados.length}`.slice(-12)
        const requestXml = requestStatusProtocol(scopedConfig, operatorAns, protocol)
        const response = await fetchTiss(endpoint, scopedConfig, requestXml)
        const text = await response.text(); const soap = requireSoapSuccessOrFault(response, text)
        await logIntegration(admin, profile.tenant_id, convenioId, 'TESTE_CONEXAO', endpoint, response.status, soap, requestXml.length)
        resultados.push({ ok: soap, http_status: response.status, codigo_prestador_operadora: trim(scopedConfig?._codigo_prestador_resolvido) || trim(scopedConfig?.codigo_prestador_operadora) })
      }
      return jsonResponse({ success: true, data: { ok: resultados.every((item) => item.ok), versao_tiss: requestedVersion, auth_type: config.auth_type, resultados } }, 200, req)
    }

    if (action === 'enviar_lote') {
      const conciliacaoId = trim(body?.conciliacao_id)
      const conciliacao = await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId)
      const xml = trim(body?.xml_content)
      if (!xml || !xml.startsWith('<')) throw new HttpError(400, 'XML TISS do lote não informado.')
      const xmlVersion = detectTissVersion(xml)
      if (xmlVersion) assertTissVersion(xmlVersion)
      const endpoint = endpointFor(config, 'lote_guias')
      const response = await fetchTiss(endpoint, config, xml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      const protocolo = extractXmlTag(text, 'numeroProtocolo') || extractXmlTag(text, 'numeroProtocoloRecebimento')
      await admin.from('conciliacoes').update({ protocolo: protocolo || conciliacao.protocolo || null, status: protocolo ? 'aguardando_processamento' : conciliacao.status, updated_at: nowIso() }).eq('id', conciliacaoId).eq('tenant_id', profile.tenant_id)
      await logIntegration(admin, profile.tenant_id, convenioId, 'ENVIO_LOTE_GUIAS', endpoint, response.status, response.ok, xml.length)
      return jsonResponse({ success: true, data: { protocolo, http_status: response.status, enviado: response.ok } }, 200, req)
    }

    if (action === 'consultar_status_protocolo') {
      const protocol = trim(body?.numero_protocolo)
      if (!protocol) throw new HttpError(400, 'Protocolo não informado.')
      const scopedConfig = await configForProtocol(admin, config, profile.tenant_id, convenioId, protocol, body)
      const endpoint = endpointFor(scopedConfig, 'status_protocolo')
      const requestXml = requestStatusProtocol(scopedConfig, operatorAns, protocol)
      const response = await fetchTiss(endpoint, scopedConfig, requestXml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      const status = extractXmlTag(text, 'statusProtocolo') || extractXmlTag(text, 'situacaoProtocolo')
      await logIntegration(admin, profile.tenant_id, convenioId, 'STATUS_PROTOCOLO', endpoint, response.status, response.ok, requestXml.length)
      return jsonResponse({ success: true, data: { protocolo: protocol, situacao: status, http_status: response.status } }, 200, req)
    }

    if (action === 'consultar_status_autorizacao') {
      const guideNumber = trim(body?.numero_guia_prestador)
      if (!guideNumber) throw new HttpError(400, 'Número da guia do prestador não informado.')
      const guide = await resolveGuide(admin, profile.tenant_id, convenioId, guideNumber)
      const scopedConfig = trim(body?.codigo_prestador_operadora) || trim(body?.escopo_prestador)
        ? configForInput(config, body)
        : (trim(guide?.codigo_prestador_operadora) ? withProviderCode(config, guide.codigo_prestador_operadora) : config)
      const requestXml = requestStatusAuthorization(scopedConfig, operatorAns, {
        numero_guia_prestador: guideNumber,
        numero_carteira: trim(body?.numero_carteira) || guide?.numero_carteira,
        atendimento_rn: trim(body?.atendimento_rn) || guide?.atendimento_rn || 'N',
        nome_beneficiario: trim(body?.nome_beneficiario) || guide?.nome_beneficiario,
      })
      const endpoint = endpointFor(scopedConfig, 'status_autorizacao')
      const response = await fetchTiss(endpoint, scopedConfig, requestXml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      const data = {
        numero_guia_prestador: guideNumber,
        numero_guia_operadora: extractXmlTag(text, 'numeroGuiaOperadora'),
        situacao: extractXmlTag(text, 'situacaoAutorizacao') || extractXmlTag(text, 'statusAutorizacao') || extractXmlTag(text, 'statusSolicitacao'),
        senha: extractXmlTag(text, 'senha'), validade_senha: extractXmlTag(text, 'dataValidadeSenha'),
        codigo_glosa: extractXmlTag(text, 'codigoGlosa'), descricao_glosa: extractXmlTag(text, 'descricaoGlosa'), http_status: response.status,
      }
      await logIntegration(admin, profile.tenant_id, convenioId, 'STATUS_AUTORIZACAO', endpoint, response.status, response.ok, requestXml.length)
      return jsonResponse({ success: true, data }, 200, req)
    }

    if (action === 'verificar_elegibilidade') {
      const scopedConfig = configForInput(config, body)
      const requestXml = requestEligibility(scopedConfig, operatorAns, body)
      const endpoint = endpointFor(scopedConfig, 'elegibilidade')
      const response = await fetchTiss(endpoint, scopedConfig, requestXml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      const resposta = extractXmlTag(text, 'respostaSolicitacao') || extractXmlTag(text, 'situacaoElegibilidade') || extractXmlTag(text, 'elegibilidade')
      const negativa = extractXmlTag(text, 'motivoNegativa') || extractXmlTag(text, 'descricaoGlosa')
      await logIntegration(admin, profile.tenant_id, convenioId, 'VERIFICA_ELEGIBILIDADE', endpoint, response.status, response.ok, requestXml.length)
      return jsonResponse({ success: true, data: { numero_carteira: trim(body?.numero_carteira), resposta, elegivel: /^(1|S|SIM|ELEGIVEL|ELEGÍVEL|AUTORIZADO)$/i.test(resposta), motivo_negativa: negativa, codigo_glosa: extractXmlTag(text, 'codigoGlosa'), validade_carteira: extractXmlTag(text, 'validadeCarteira'), http_status: response.status } }, 200, req)
    }

    if (action === 'enviar_recurso_glosa') {
      const conciliacaoId = trim(body?.conciliacao_id)
      const conciliacao = await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId)
      const resourceIds = Array.isArray(body?.recurso_ids)
        ? [...new Set(body.recurso_ids.map(trim).filter(Boolean))]
        : []

      let xml = ''
      let xmlVersion = requestedVersion
      let scopedConfig = configForConciliacao(config, conciliacao, body)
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
        if (loaded.providerCode) scopedConfig = withProviderCode(config, loaded.providerCode)
        generated = buildResourceGlosaRequest(scopedConfig, operatorAns, loaded.input)
        xml = generated.xml
        xmlVersion = generated.versao_tiss
      } else {
        // Compatibilidade temporária com clientes anteriores. O novo frontend
        // envia IDs e nunca confia em XML montado pelo navegador.
        xml = trim(body?.xml_content)
        if (!xml || !xml.startsWith('<')) throw new HttpError(400, 'Informe recurso_ids para geração segura ou XML TISS legado do recurso de glosa.')
        xmlVersion = detectTissVersion(xml) || requestedVersion
        assertTissVersion(xmlVersion)
      }

      if (Array.isArray(scopedConfig.versoes_aceitas) && !scopedConfig.versoes_aceitas.includes(xmlVersion)) {
        throw new HttpError(400, `A operadora não está configurada para aceitar TISS ${xmlVersion}.`)
      }
      const endpoint = endpointFor(scopedConfig, 'recurso_glosa')
      const response = await fetchTiss(endpoint, scopedConfig, xml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      const protocol = extractXmlTag(text, 'numeroProtocolo') || extractXmlTag(text, 'numeroProtocoloRecebimento') || extractXmlTag(text, 'numeroProtocoloRecurso')
      await updateResourceProtocol(admin, profile.tenant_id, conciliacaoId, protocol, resourceIds)
      await logIntegration(admin, profile.tenant_id, convenioId, 'ENVIO_RECURSO_GLOSA', endpoint, response.status, response.ok, xml.length)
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
        },
      }, 200, req)
    }

    if (action === 'consultar_status_recurso') {
      const protocol = trim(body?.numero_protocolo)
      if (!protocol) throw new HttpError(400, 'Protocolo do recurso não informado.')
      const conciliacaoId = trim(body?.conciliacao_id) || null
      const conciliacao = conciliacaoId ? await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId) : null
      const scopedConfig = conciliacao
        ? configForConciliacao(config, conciliacao, body)
        : await configForProtocol(admin, config, profile.tenant_id, convenioId, protocol, body)
      const endpoint = endpointFor(scopedConfig, 'status_recurso_glosa')
      const requestXml = requestStatusResource(scopedConfig, operatorAns, protocol)
      const response = await fetchTiss(endpoint, scopedConfig, requestXml)
      const text = await response.text(); requireSoapSuccessOrFault(response, text)
      const queued = await persistIncomingXml({ admin, userId: user.id, tenantId: profile.tenant_id, convenioId, conciliacaoId, requestProtocol: protocol, expectedType: 'STATUS_RECURSO_GLOSA', endpoint, httpStatus: response.status, requestedVersion, xml: text })
      const status = extractXmlTag(text, 'situacaoRecurso') || extractXmlTag(text, 'statusProtocolo') || extractXmlTag(text, 'situacaoProtocoloRecurso')
      await logIntegration(admin, profile.tenant_id, convenioId, 'STATUS_RECURSO_GLOSA', endpoint, response.status, response.ok, requestXml.length)
      return jsonResponse({ success: true, data: { protocolo: protocol, status, http_status: response.status, mensagem_recebida: queued } }, 200, req)
    }

    if (action === 'solicitar_demonstrativo_retorno') {
      const conciliacaoId = trim(body?.conciliacao_id) || null
      const conciliacao = conciliacaoId ? await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId) : null
      const scopedConfig = conciliacao ? configForConciliacao(config, conciliacao, body) : configForInput(config, body)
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
        metadataExtra: testMode ? {
          registro_teste: true,
          modo_teste: true,
          origem_teste: 'consulta_manual_segura',
        } : {},
      })
      await logIntegration(admin, profile.tenant_id, convenioId, 'SOLIC_DEMONSTRATIVO_RETORNO', endpoint, response.status, response.ok, request.xml.length)
      return jsonResponse({ success: true, data: { http_status: response.status, mensagem_recebida: queued, modo_teste: testMode } }, 200, req)
    }

    throw new HttpError(400, `Ação desconhecida: ${action}`)
  } catch (error) {
    return errorResponse(error, req)
  }
})
