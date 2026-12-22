import { restoreArchivedTissByHash } from '../_shared/tissArchiveRecovery.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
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
  buildTissHeader,
  buildTissWebServiceEnvelope,
  detectTissMessageType,
  detectTissVersion,
  escapeXml,
  extractXmlTag,
  providerContractXml,
  sha256Hex,
  TISS_DEFAULT_VERSION,
  TISS_SUPPORTED_VERSIONS,
} from '../_shared/tiss.ts'

import { assertTissPayloadBeforeTransport } from '../_shared/tissSchemaValidation.ts'

const ADMIN_ROLES = ['admin_grupo']
const ALLOWED_AUTH_TYPES = ['BASIC', 'API_KEY', 'NONE', 'CERTIFICATE', 'OAUTH2']
const ALLOWED_DEMO_TYPES = ['ANALISE_CONTA', 'PAGAMENTO', 'RETORNO_RECURSO_GLOSA']

const digits = (value: unknown) => String(value || '').replace(/\D/g, '')
const trim = (value: unknown) => String(value ?? '').trim()
const nowIso = () => new Date().toISOString()

const assertHttpsOrRelative = (value: unknown, label: string) => {
  const text = trim(value)
  if (!text) return ''
  if (text.startsWith('/')) return text
  let url: URL
  try { url = new URL(text) } catch { throw new HttpError(400, `${label} inválido.`) }
  if (url.protocol !== 'https:') throw new HttpError(400, `${label} deve usar HTTPS.`)
  return url.toString()
}

const mergeEndpoint = (base: string, configured: unknown, fallbackPath: string) => {
  const explicit = trim(configured)
  if (explicit) {
    if (/^https:\/\//i.test(explicit)) return explicit
    if (/^http:\/\//i.test(explicit)) throw new HttpError(400, 'Endpoints TISS devem usar HTTPS.')
    return new URL(explicit, base.endsWith('/') ? base : `${base}/`).toString()
  }
  return new URL(fallbackPath, base.endsWith('/') ? base : `${base}/`).toString()
}

const endpointFor = (config: any, kind: string) => {
  const base = assertHttpsOrRelative(config?.url_base, 'URL base')
  if (!base || !/^https:\/\//i.test(base)) throw new HttpError(400, 'URL base HTTPS não configurada.')

  const map: Record<string, [string, string]> = {
    lote_guias: ['url_lote_guias', 'tissLoteGuias'],
    status_protocolo: ['url_status_protocolo', 'tissSolicitacaoStatusProtocolo'],
    status_autorizacao: ['url_status_autorizacao', 'tissSolicitacaoStatusAutorizacao'],
    elegibilidade: ['url_verifica_elegibilidade', 'tissVerificaElegibilidade'],
    recurso_glosa: ['url_recurso_glosa', 'tissRecursoGlosa'],
    status_recurso_glosa: ['url_status_recurso_glosa', 'tissSolicitacaoStatusRecursoGlosa'],
    solicitacao_demonstrativo: ['url_solicitacao_demonstrativo', 'tissSolicitacaoDemonstrativoRetorno'],
  }
  const entry = map[kind]
  if (!entry) throw new HttpError(400, 'Tipo de endpoint TISS inválido.')
  return mergeEndpoint(base, config?.[entry[0]], entry[1])
}

const authHeaders = (config: any) => {
  const headers: Record<string, string> = {
    'Content-Type': 'text/xml; charset=utf-8',
    Accept: 'text/xml, application/soap+xml',
    SOAPAction: '',
  }

  const authType = String(config?.auth_type || 'NONE').toUpperCase()
  if (authType === 'BASIC') {
    if (!config?.login || !config?.senha) throw new HttpError(400, 'Login e senha TISS não configurados.')
    headers.Authorization = `Basic ${btoa(`${config.login}:${config.senha}`)}`
  } else if (authType === 'API_KEY') {
    if (!config?.api_key) throw new HttpError(400, 'API key TISS não configurada.')
    headers['X-API-Key'] = String(config.api_key)
  } else if (authType === 'CERTIFICATE') {
    throw new HttpError(501, 'Autenticação com certificado cliente exige conector TLS dedicado e ainda não está habilitada neste runtime.')
  } else if (authType === 'OAUTH2') {
    throw new HttpError(501, 'Autenticação OAuth2 exige configuração do token endpoint da operadora e ainda não está habilitada.')
  }

  return headers
}

const fetchSoap = async (endpoint: string, config: any, body: string) => {
  if (String(config?.versao_padrao || '') === '4.01.00') {
    throw new HttpError(409, 'Operações TISS 4.01.00 devem usar o conector integracao-tiss, que aplica validação XSD oficial antes do transporte.')
  }
  assertTissPayloadBeforeTransport(config, body)
  const controller = new AbortController()
  const timeout = Math.min(180, Math.max(5, Number(config?.timeout_segundos || 60))) * 1000
  const timer = setTimeout(() => controller.abort(), timeout)
  try {
    return await fetch(endpoint, {
      method: 'POST',
      headers: authHeaders(config),
      body,
      signal: controller.signal,
      redirect: 'error',
    })
  } catch (error) {
    if ((error as Error)?.name === 'AbortError') throw new HttpError(504, 'Tempo limite excedido ao chamar o webservice da operadora.')
    throw error
  } finally {
    clearTimeout(timer)
  }
}

const loadConvenio = async (admin: any, tenantId: string, convenioId: string) => {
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

const loadConfig = async (admin: any, tenantId: string, convenioId: string) => {
  await loadConvenio(admin, tenantId, convenioId)
  const { data, error } = await admin.from('convenios_integracao').select('*').eq('convenio_id', convenioId).maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Integração TISS ainda não configurada para este convênio.')
  return data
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
  login: config.login || '',
  senha: '',
  api_key: '',
  senha_configurada: Boolean(config.senha),
  api_key_configurada: Boolean(config.api_key),
  cnpj_prestador: config.cnpj_prestador || '',
  nome_prestador: config.nome_prestador || '',
  registro_ans_prestador: config.registro_ans_prestador || '',
  codigo_prestador_operadora: config.codigo_prestador_operadora || '',
  versao_padrao: config.versao_padrao || TISS_DEFAULT_VERSION,
  versoes_aceitas: config.versoes_aceitas || TISS_SUPPORTED_VERSIONS,
  timeout_segundos: Number(config.timeout_segundos || 60),
  ativo: config.ativo !== false,
  sincronizacao_automatica: Boolean(config.sincronizacao_automatica),
  intervalo_sincronizacao_minutos: Number(config.intervalo_sincronizacao_minutos || 60),
  tipos_demonstrativos: config.tipos_demonstrativos || ALLOWED_DEMO_TYPES,
  ultima_sincronizacao_em: config.ultima_sincronizacao_em || null,
  ultima_sincronizacao_status: config.ultima_sincronizacao_status || null,
})

const saveConfig = async (admin: any, tenantId: string, convenioId: string, input: any) => {
  await loadConvenio(admin, tenantId, convenioId)
  const version = assertTissVersion(input?.versao_padrao || TISS_DEFAULT_VERSION)
  const authType = String(input?.auth_type || 'NONE').toUpperCase()
  if (!ALLOWED_AUTH_TYPES.includes(authType)) throw new HttpError(400, 'Tipo de autenticação inválido.')

  const accepted = Array.isArray(input?.versoes_aceitas)
    ? input.versoes_aceitas.map(assertTissVersion)
    : [...TISS_SUPPORTED_VERSIONS]
  const demoTypes = Array.isArray(input?.tipos_demonstrativos)
    ? input.tipos_demonstrativos.filter((item: unknown) => ALLOWED_DEMO_TYPES.includes(String(item)))
    : [...ALLOWED_DEMO_TYPES]
  if (!demoTypes.length) throw new HttpError(400, 'Selecione ao menos um tipo de demonstrativo.')

  const interval = Math.min(1440, Math.max(15, Number(input?.intervalo_sincronizacao_minutos || 60)))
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
    login: trim(input?.login),
    cnpj_prestador: digits(input?.cnpj_prestador),
    nome_prestador: trim(input?.nome_prestador),
    codigo_prestador_operadora: trim(input?.codigo_prestador_operadora),
    versao_padrao: version,
    versoes_aceitas: [...new Set(accepted)],
    timeout_segundos: Math.min(180, Math.max(5, Number(input?.timeout_segundos || 60))),
    ativo: input?.ativo !== false,
    sincronizacao_automatica: Boolean(input?.sincronizacao_automatica),
    intervalo_sincronizacao_minutos: interval,
    tipos_demonstrativos: demoTypes,
    updated_at: new Date().toISOString(),
  }

  if (input?.senha) payload.senha = String(input.senha)
  if (input?.api_key) payload.api_key = String(input.api_key)

  const { data: existing, error: existingError } = await admin.from('convenios_integracao').select('id').eq('convenio_id', convenioId).maybeSingle()
  if (existingError) throw existingError

  const query = existing
    ? admin.from('convenios_integracao').update(payload).eq('id', existing.id)
    : admin.from('convenios_integracao').insert(payload)
  const { data, error } = await query.select('*').single()
  if (error) throw error
  return sanitizeConfig(data)
}

const requireConciliacao = async (admin: any, tenantId: string, conciliacaoId: string, convenioId: string) => {
  if (!conciliacaoId) throw new HttpError(400, 'Conciliação não informada.')
  const { data, error } = await admin
    .from('conciliacoes')
    .select('id, tenant_id, convenio_id, numero_lote, protocolo, status')
    .eq('id', conciliacaoId)
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Conciliação não encontrada para este convênio/tenant.')
  return data
}

const logIntegration = async (admin: any, tenantId: string, convenioId: string, type: string, endpoint: string, status: number, success: boolean, requestBytes: number, errorMessage = '') => {
  const { error } = await admin.from('integracao_logs').insert({
    convenio_id: convenioId,
    tipo: type,
    endpoint,
    request_body: JSON.stringify({ bytes: requestBytes, tenant_id: tenantId }),
    response_body: '',
    status_code: status,
    success,
    error_message: errorMessage || null,
    created_at: new Date().toISOString(),
  })
  if (error) console.warn('Falha ao gravar log sanitizado:', error.message)
}

const persistIncomingXml = async ({
  admin,
  userId,
  tenantId,
  convenioId,
  conciliacaoId = null,
  requestProtocol = '',
  expectedType = '',
  endpoint,
  httpStatus,
  requestedVersion,
  xml,
}: any) => {
  const hash = await sha256Hex(xml)
  const { data: existing, error: existingError } = await admin
    .from('tiss_mensagens_recebidas')
    .select('id, status_processamento, storage_path, tipo_mensagem, versao_tiss')
    .eq('tenant_id', tenantId)
    .eq('hash_sha256', hash)
    .maybeSingle()
  if (existingError) throw existingError
  if (existing) return { ...existing, duplicate: true, hash_sha256: hash }
  const historical = await restoreArchivedTissByHash(admin, tenantId, hash)
  if (historical) return historical

  const dateFolder = new Date().toISOString().slice(0, 10)
  const storagePath = `${tenantId}/tiss-auto/${dateFolder}/${hash}.xml`
  const fileName = `tiss_${expectedType || 'retorno'}_${hash.slice(0, 12)}.xml`
  const version = detectTissVersion(xml) || requestedVersion || null
  const detectedType = detectTissMessageType(xml)
  const messageType = detectedType === 'DESCONHECIDO' ? (expectedType || 'DESCONHECIDO') : detectedType
  const protocol = requestProtocol || extractXmlTag(xml, 'numeroProtocolo') || extractXmlTag(xml, 'numeroProtocoloRecurso')
  const demonstrative = extractXmlTag(xml, 'numeroDemonstrativo')

  const { error: uploadError } = await admin.storage.from('anexos').upload(
    storagePath,
    new Blob([xml], { type: 'application/xml;charset=utf-8' }),
    { contentType: 'application/xml', upsert: false, cacheControl: '3600' },
  )
  if (uploadError) throw uploadError

  const { data: attachment, error: attachmentError } = await admin.from('anexos').insert({
    tenant_id: tenantId,
    conciliacao_id: conciliacaoId || null,
    categoria: 'xml_tiss_webservice',
    nome: fileName,
    descricao: `XML TISS recebido automaticamente da operadora (${messageType}).`,
    url: null,
    storage_path: storagePath,
    tipo: 'application/xml',
    tamanho: new TextEncoder().encode(xml).byteLength,
    created_by: userId || null,
  }).select('id').single()
  if (attachmentError) {
    await admin.storage.from('anexos').remove([storagePath])
    throw attachmentError
  }

  const { data: queued, error: queueError } = await admin.from('tiss_mensagens_recebidas').insert({
    tenant_id: tenantId,
    convenio_id: convenioId,
    conciliacao_id: conciliacaoId || null,
    origem: 'webservice',
    tipo_mensagem: messageType,
    versao_tiss: version,
    numero_protocolo: protocol || null,
    numero_demonstrativo: demonstrative || null,
    hash_sha256: hash,
    storage_path: storagePath,
    status_processamento: 'pendente',
    metadata: {
      anexo_id: attachment.id,
      endpoint,
      http_status: httpStatus,
      versao_solicitada: requestedVersion,
      tipo_esperado: expectedType,
    },
  }).select('id, status_processamento, storage_path, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo').single()

  if (queueError) {
    await admin.from('anexos').delete().eq('id', attachment.id)
    await admin.storage.from('anexos').remove([storagePath])
    throw queueError
  }

  return { ...queued, duplicate: false, hash_sha256: hash }
}

const requireSoapSuccessOrFault = (response: Response, text: string) => {
  const isSoap = /<[^>]*(Envelope|Fault|mensagemTISS|demonstrativo|situacao|protocolo)[^>]*>/i.test(text)
  if (!response.ok && !isSoap) throw new HttpError(502, `Operadora respondeu HTTP ${response.status} sem mensagem SOAP/TISS reconhecível.`)
  return isSoap
}

const requestStatusProtocol = (config: any, operatorAns: string, protocol: string) => {
  const provider = providerContractXml(config)
  const header = buildTissHeader(config, operatorAns, 'SOLIC_STATUS_PROTOCOLO')
  return buildTissWebServiceEnvelope({
    wrapper: 'solicitacaoStatusProtocoloWS',
    bodyElement: 'solicitacaoStatusProtocolo',
    bodyXml: `${provider.xml}<tiss:numeroProtocolo>${escapeXml(protocol)}</tiss:numeroProtocolo>`,
    bodyValues: [...provider.values, protocol],
    header,
  })
}

const requestStatusResource = (config: any, operatorAns: string, protocol: string) => {
  const provider = providerContractXml(config)
  const header = buildTissHeader(config, operatorAns, 'SOLIC_STATUS_RECURSO_GLOSA')
  return buildTissWebServiceEnvelope({
    wrapper: 'solicitacaoStatusRecursoGlosaWS',
    bodyElement: 'solicitacaoStatusProtocoloRecurso',
    bodyXml: `${provider.xml}<tiss:numeroProtocolo>${escapeXml(protocol)}</tiss:numeroProtocolo>`,
    bodyValues: [...provider.values, protocol],
    header,
  })
}

const requestDemonstrative = (config: any, operatorAns: string, input: any) => {
  const type = String(input?.tipo || '').toUpperCase()
  const provider = providerContractXml(config)
  const requestDate = new Date().toISOString().slice(0, 10)
  const header = buildTissHeader(config, operatorAns, 'SOLIC_DEMONSTRATIVO_RETORNO')

  if (type === 'ANALISE_CONTA') {
    const protocols = (Array.isArray(input?.protocolos) ? input.protocolos : [input?.numero_protocolo])
      .map(trim)
      .filter(Boolean)
      .slice(0, 30)
    if (!protocols.length) throw new HttpError(400, 'Informe ao menos um protocolo para solicitar o demonstrativo de análise de conta.')
    const protocolXml = protocols.map((protocol: string) => `<tiss:numeroProtocolo>${escapeXml(protocol)}</tiss:numeroProtocolo>`).join('')
    return {
      expectedType: 'DEMONSTRATIVO_ANALISE_CONTA',
      requestProtocol: protocols.length === 1 ? protocols[0] : '',
      xml: buildTissWebServiceEnvelope({
        wrapper: 'solicitacaoDemonstrativoRetornoWS',
        bodyElement: 'solicitacaoDemonstrativoRetorno',
        bodyXml: `<tiss:demonstrativoAnalise>${provider.xml}<tiss:dataSolicitacao>${requestDate}</tiss:dataSolicitacao><tiss:protocolos>${protocolXml}</tiss:protocolos></tiss:demonstrativoAnalise>`,
        bodyValues: [...provider.values, requestDate, ...protocols],
        header,
      }),
    }
  }

  if (type === 'PAGAMENTO') {
    const paymentType = trim(input?.tipo_demonstrativo)
    if (!paymentType) throw new HttpError(400, 'Informe tipo_demonstrativo conforme o domínio TISS aceito pela operadora.')
    const paymentDate = trim(input?.data_pagamento)
    const competence = trim(input?.competencia)
    if (!paymentDate && !competence) throw new HttpError(400, 'Informe data_pagamento ou competencia para solicitar demonstrativo de pagamento.')
    if (paymentDate && competence) throw new HttpError(400, 'Informe apenas data_pagamento ou competencia, não ambos.')
    const periodXml = paymentDate
      ? `<tiss:dataPagamento>${escapeXml(paymentDate)}</tiss:dataPagamento>`
      : `<tiss:competencia>${escapeXml(competence)}</tiss:competencia>`
    const periodValue = paymentDate || competence
    return {
      expectedType: 'DEMONSTRATIVO_PAGAMENTO',
      requestProtocol: '',
      xml: buildTissWebServiceEnvelope({
        wrapper: 'solicitacaoDemonstrativoRetornoWS',
        bodyElement: 'solicitacaoDemonstrativoRetorno',
        bodyXml: `<tiss:demonstrativoPagamento>${provider.xml}<tiss:dataSolicitacao>${requestDate}</tiss:dataSolicitacao><tiss:tipoDemonstrativo>${escapeXml(paymentType)}</tiss:tipoDemonstrativo><tiss:periodo>${periodXml}</tiss:periodo></tiss:demonstrativoPagamento>`,
        bodyValues: [...provider.values, requestDate, paymentType, periodValue],
        header,
      }),
    }
  }

  throw new HttpError(400, 'Tipo de demonstrativo inválido. Use ANALISE_CONTA ou PAGAMENTO.')
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    try {
      assertAllowedOrigin(req)
      return new Response('ok', { headers: corsHeadersForRequest(req) })
    } catch (error) {
      return errorResponse(error, req)
    }
  }
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Método não permitido.' }, 405, req)

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
    { auth: { autoRefreshToken: false, persistSession: false } },
  )

  try {
    const { user, profile } = await requireActiveProfile(req, admin)
    const body = await req.json()
    const action = trim(body?.acao)
    const convenioId = trim(body?.convenio_id)
    const convenio = await loadConvenio(admin, profile.tenant_id, convenioId)
    const operatorAns = digits(convenio.registro_ans || convenio.codigo_ans)

    if (action === 'obter_configuracao') {
      requireRole(profile, ADMIN_ROLES)
      const config = await loadConfig(admin, profile.tenant_id, convenioId)
      return jsonResponse({ success: true, data: sanitizeConfig(config) }, 200, req)
    }

    if (action === 'salvar_configuracao') {
      requireRole(profile, ADMIN_ROLES)
      const data = await saveConfig(admin, profile.tenant_id, convenioId, body?.config || {})
      return jsonResponse({ success: true, data }, 200, req)
    }

    if (action === 'reprocessar_mensagem_tiss') {
      requireRole(profile, ADMIN_ROLES)
      const messageId = trim(body?.mensagem_id)
      if (!messageId) throw new HttpError(400, 'Mensagem TISS não informada.')
      const { data: message, error: messageError } = await admin
        .from('tiss_mensagens_recebidas')
        .select('id, convenio_id, status_processamento, metadata')
        .eq('id', messageId)
        .eq('tenant_id', profile.tenant_id)
        .eq('convenio_id', convenioId)
        .maybeSingle()
      if (messageError) throw messageError
      if (!message) throw new HttpError(404, 'Mensagem TISS não encontrada nesta organização.')
      if (message.status_processamento === 'processando') throw new HttpError(409, 'A mensagem já está sendo processada.')
      const { data, error } = await admin
        .from('tiss_mensagens_recebidas')
        .update({
          status_processamento: 'pendente',
          erro_processamento: null,
          processado_em: null,
          updated_at: nowIso(),
          metadata: { ...(message.metadata || {}), reprocessamento_solicitado_em: nowIso(), reprocessamento_solicitado_por: user.id },
        })
        .eq('id', messageId)
        .eq('tenant_id', profile.tenant_id)
        .select('id, status_processamento, tentativas, updated_at')
        .single()
      if (error) throw error
      return jsonResponse({ success: true, data }, 200, req)
    }

    if (action === 'ignorar_mensagem_tiss') {
      requireRole(profile, ADMIN_ROLES)
      const messageId = trim(body?.mensagem_id)
      if (!messageId) throw new HttpError(400, 'Mensagem TISS não informada.')
      const { data: message, error: messageError } = await admin
        .from('tiss_mensagens_recebidas')
        .select('id, convenio_id, status_processamento, metadata')
        .eq('id', messageId)
        .eq('tenant_id', profile.tenant_id)
        .eq('convenio_id', convenioId)
        .maybeSingle()
      if (messageError) throw messageError
      if (!message) throw new HttpError(404, 'Mensagem TISS não encontrada nesta organização.')
      if (message.status_processamento === 'processado') throw new HttpError(409, 'Mensagem já processada não pode ser ignorada.')
      if (message.status_processamento === 'processando') throw new HttpError(409, 'Aguarde o processamento em andamento antes de ignorar.')
      const { data, error } = await admin
        .from('tiss_mensagens_recebidas')
        .update({
          status_processamento: 'ignorado',
          updated_at: nowIso(),
          metadata: { ...(message.metadata || {}), ignorado_em: nowIso(), ignorado_por: user.id },
        })
        .eq('id', messageId)
        .eq('tenant_id', profile.tenant_id)
        .select('id, status_processamento, tentativas, updated_at')
        .single()
      if (error) throw error
      return jsonResponse({ success: true, data }, 200, req)
    }

    const config = await loadConfig(admin, profile.tenant_id, convenioId)
    if (config.ativo === false) throw new HttpError(409, 'Integração TISS está desativada para este convênio.')
    const requestedVersion = assertTissVersion(config.versao_padrao || TISS_DEFAULT_VERSION)

    if (action === 'testar_conexao') {
      requireRole(profile, ADMIN_ROLES)
      const endpoint = endpointFor(config, 'status_protocolo')
      const protocol = `9${Date.now()}`.slice(-12)
      const requestXml = requestStatusProtocol(config, operatorAns, protocol)
      const response = await fetchSoap(endpoint, config, requestXml)
      const text = await response.text()
      const soap = requireSoapSuccessOrFault(response, text)
      await logIntegration(admin, profile.tenant_id, convenioId, 'TESTE_CONEXAO', endpoint, response.status, soap, requestXml.length)
      return jsonResponse({ success: true, data: { ok: soap, http_status: response.status, endpoint, versao_tiss: requestedVersion } }, 200, req)
    }

    if (action === 'enviar_lote') {
      const conciliacaoId = trim(body?.conciliacao_id)
      const conciliacao = await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId)
      const xml = trim(body?.xml_content)
      if (!xml || !xml.startsWith('<')) throw new HttpError(400, 'XML TISS do lote não informado.')
      const endpoint = endpointFor(config, 'lote_guias')
      const response = await fetchSoap(endpoint, config, xml)
      const text = await response.text()
      requireSoapSuccessOrFault(response, text)
      const protocolo = extractXmlTag(text, 'numeroProtocolo') || extractXmlTag(text, 'numeroProtocoloRecebimento')
      await admin.from('conciliacoes').update({
        protocolo: protocolo || conciliacao.protocolo || null,
        status: protocolo ? 'aguardando_processamento' : conciliacao.status,
        updated_at: nowIso(),
      }).eq('id', conciliacaoId).eq('tenant_id', profile.tenant_id)
      await logIntegration(admin, profile.tenant_id, convenioId, 'ENVIO_LOTE_GUIAS', endpoint, response.status, response.ok, xml.length)
      return jsonResponse({ success: true, data: { protocolo, http_status: response.status, enviado: response.ok } }, 200, req)
    }

    if (action === 'consultar_status_protocolo') {
      const protocol = trim(body?.numero_protocolo)
      if (!protocol) throw new HttpError(400, 'Protocolo não informado.')
      const endpoint = endpointFor(config, 'status_protocolo')
      const requestXml = requestStatusProtocol(config, operatorAns, protocol)
      const response = await fetchSoap(endpoint, config, requestXml)
      const text = await response.text()
      requireSoapSuccessOrFault(response, text)
      const status = extractXmlTag(text, 'statusProtocolo') || extractXmlTag(text, 'situacaoProtocolo')
      await logIntegration(admin, profile.tenant_id, convenioId, 'STATUS_PROTOCOLO', endpoint, response.status, response.ok, requestXml.length)
      return jsonResponse({ success: true, data: { protocolo: protocol, situacao: status, http_status: response.status } }, 200, req)
    }

    if (action === 'consultar_status_recurso') {
      const protocol = trim(body?.numero_protocolo)
      if (!protocol) throw new HttpError(400, 'Protocolo do recurso não informado.')
      const conciliacaoId = trim(body?.conciliacao_id) || null
      if (conciliacaoId) await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId)
      const endpoint = endpointFor(config, 'status_recurso_glosa')
      const requestXml = requestStatusResource(config, operatorAns, protocol)
      const response = await fetchSoap(endpoint, config, requestXml)
      const text = await response.text()
      requireSoapSuccessOrFault(response, text)
      const queued = await persistIncomingXml({
        admin,
        userId: user.id,
        tenantId: profile.tenant_id,
        convenioId,
        conciliacaoId,
        requestProtocol: protocol,
        expectedType: 'RETORNO_RECURSO_GLOSA',
        endpoint,
        httpStatus: response.status,
        requestedVersion,
        xml: text,
      })
      const status = extractXmlTag(text, 'situacaoRecurso') || extractXmlTag(text, 'statusProtocolo') || extractXmlTag(text, 'situacaoProtocoloRecurso')
      await logIntegration(admin, profile.tenant_id, convenioId, 'STATUS_RECURSO_GLOSA', endpoint, response.status, response.ok, requestXml.length)
      return jsonResponse({ success: true, data: { protocolo: protocol, status, http_status: response.status, mensagem_recebida: queued } }, 200, req)
    }

    if (action === 'solicitar_demonstrativo_retorno') {
      const conciliacaoId = trim(body?.conciliacao_id) || null
      if (conciliacaoId) await requireConciliacao(admin, profile.tenant_id, conciliacaoId, convenioId)
      const request = requestDemonstrative(config, operatorAns, body)
      const endpoint = endpointFor(config, 'solicitacao_demonstrativo')
      const response = await fetchSoap(endpoint, config, request.xml)
      const text = await response.text()
      requireSoapSuccessOrFault(response, text)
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
      })
      await logIntegration(admin, profile.tenant_id, convenioId, 'SOLIC_DEMONSTRATIVO_RETORNO', endpoint, response.status, response.ok, request.xml.length)
      return jsonResponse({ success: true, data: { http_status: response.status, mensagem_recebida: queued } }, 200, req)
    }

    if (action === 'consultar_status_autorizacao' || action === 'verificar_elegibilidade' || action === 'enviar_recurso_glosa') {
      throw new HttpError(501, 'Este fluxo está sendo migrado para adapters TISS versionados e não foi habilitado nesta versão do conector seguro.')
    }

    throw new HttpError(400, `Ação desconhecida: ${action}`)
  } catch (error) {
    return errorResponse(error, req)
  }
})

