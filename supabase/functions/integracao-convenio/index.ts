import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const ADMIN_ROLES = new Set(['admin_grupo'])
const MAX_XML_BYTES = 5 * 1024 * 1024

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
})

const httpError = (status: number, message: string) => Object.assign(new Error(message), { status })
const escapeXml = (value: unknown) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&apos;')

const normalizeRole = (role: unknown) => String(role || '').trim().toLowerCase()

const requireCaller = async (admin: any, req: Request) => {
  const authHeader = req.headers.get('Authorization') || ''
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
  if (!token) throw httpError(401, 'Autenticação obrigatória.')

  const { data: authData, error: authError } = await admin.auth.getUser(token)
  if (authError || !authData?.user) throw httpError(401, 'Sessão inválida ou expirada.')

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id, tenant_id, role, status')
    .eq('id', authData.user.id)
    .maybeSingle()

  if (profileError) throw profileError
  if (!profile?.tenant_id) throw httpError(403, 'Perfil de acesso não configurado.')
  if (profile.status && profile.status !== 'ativo') throw httpError(403, 'Usuário inativo.')

  return {
    userId: authData.user.id,
    tenantId: profile.tenant_id,
    role: normalizeRole(profile.role),
  }
}

const requireAdmin = (caller: any) => {
  if (!ADMIN_ROLES.has(caller.role)) throw httpError(403, 'Ação permitida somente para administradores.')
}

const requireConvenio = async (admin: any, caller: any, convenioId: string) => {
  if (!convenioId) throw httpError(400, 'Convênio não informado.')

  const { data, error } = await admin
    .from('convenios')
    .select('id, tenant_id, nome')
    .eq('id', convenioId)
    .maybeSingle()

  if (error) throw error
  if (!data) throw httpError(404, 'Convênio não encontrado.')
  if (String(data.tenant_id) !== String(caller.tenantId)) throw httpError(403, 'Convênio fora do tenant atual.')
  return data
}

const requireConciliacao = async (admin: any, caller: any, conciliacaoId: string, convenioId?: string) => {
  if (!conciliacaoId) throw httpError(400, 'Conciliação não informada.')

  const { data, error } = await admin
    .from('conciliacoes')
    .select('id, tenant_id, convenio_id, status')
    .eq('id', conciliacaoId)
    .maybeSingle()

  if (error) throw error
  if (!data) throw httpError(404, 'Conciliação não encontrada.')
  if (String(data.tenant_id) !== String(caller.tenantId)) throw httpError(403, 'Conciliação fora do tenant atual.')
  if (convenioId && data.convenio_id && String(data.convenio_id) !== String(convenioId)) {
    throw httpError(400, 'Convênio não corresponde à conciliação.')
  }
  return data
}

const sanitizeConfig = (config: any) => config ? ({
  id: config.id,
  convenio_id: config.convenio_id,
  url_base: config.url_base || '',
  url_lote_guias: config.url_lote_guias || '',
  url_status_protocolo: config.url_status_protocolo || '',
  url_status_autorizacao: config.url_status_autorizacao || '',
  url_verifica_elegibilidade: config.url_verifica_elegibilidade || '',
  url_recurso_glosa: config.url_recurso_glosa || '',
  auth_type: config.auth_type || 'BASIC',
  login: config.login || '',
  senha_configurada: Boolean(config.senha),
  api_key_configurada: Boolean(config.api_key),
  cnpj_prestador: config.cnpj_prestador || '',
  registro_ans_prestador: config.registro_ans_prestador || '',
  codigo_prestador_operadora: config.codigo_prestador_operadora || '',
  versao_padrao: config.versao_padrao || '4.02.00',
  timeout_segundos: Number(config.timeout_segundos || 60),
  ativo: config.ativo !== false,
  updated_at: config.updated_at || null,
}) : null

const loadConfig = async (admin: any, caller: any, convenioId: string) => {
  await requireConvenio(admin, caller, convenioId)

  const { data, error } = await admin
    .from('convenios_integracao')
    .select('*')
    .eq('convenio_id', convenioId)
    .maybeSingle()

  if (error) throw error
  if (!data) throw httpError(404, 'Integração ainda não configurada para este convênio.')
  if (data.ativo === false) throw httpError(409, 'Integração desativada para este convênio.')
  return data
}

const saveConfig = async (admin: any, caller: any, convenioId: string, input: Record<string, unknown>) => {
  requireAdmin(caller)
  await requireConvenio(admin, caller, convenioId)

  const { data: existing, error: existingError } = await admin
    .from('convenios_integracao')
    .select('*')
    .eq('convenio_id', convenioId)
    .maybeSingle()

  if (existingError) throw existingError

  const urlBase = String(input.url_base || '').trim()
  if (!/^https:\/\//i.test(urlBase)) throw httpError(400, 'A URL base deve usar HTTPS.')

  const authType = String(input.auth_type || 'BASIC').trim().toUpperCase()
  if (!['BASIC', 'API_KEY', 'CERTIFICATE', 'OAUTH'].includes(authType)) throw httpError(400, 'Tipo de autenticação inválido.')

  const payload: Record<string, unknown> = {
    convenio_id: convenioId,
    url_base: urlBase,
    url_lote_guias: String(input.url_lote_guias || '').trim(),
    url_status_protocolo: String(input.url_status_protocolo || '').trim(),
    url_status_autorizacao: String(input.url_status_autorizacao || '').trim(),
    url_verifica_elegibilidade: String(input.url_verifica_elegibilidade || '').trim(),
    url_recurso_glosa: String(input.url_recurso_glosa || '').trim(),
    auth_type: authType,
    login: String(input.login ?? existing?.login ?? '').trim(),
    cnpj_prestador: String(input.cnpj_prestador || '').replace(/\D/g, ''),
    registro_ans_prestador: String(input.registro_ans_prestador || '').trim(),
    codigo_prestador_operadora: String(input.codigo_prestador_operadora || '').trim(),
    versao_padrao: String(input.versao_padrao || '4.02.00').trim(),
    timeout_segundos: Math.min(180, Math.max(5, Number(input.timeout_segundos || 60))),
    ativo: input.ativo !== false,
    updated_at: new Date().toISOString(),
  }

  const senha = String(input.senha || '')
  const apiKey = String(input.api_key || '')
  if (senha) payload.senha = senha
  else if (existing?.senha) payload.senha = existing.senha
  if (apiKey) payload.api_key = apiKey
  else if (existing?.api_key) payload.api_key = existing.api_key

  const query = existing?.id
    ? admin.from('convenios_integracao').update(payload).eq('id', existing.id).select('*').single()
    : admin.from('convenios_integracao').insert(payload).select('*').single()

  const { data, error } = await query
  if (error) throw error
  return sanitizeConfig(data)
}

const joinUrl = (base: string, path: string) => {
  if (/^https?:\/\//i.test(path || '')) return path
  return `${String(base || '').replace(/\/$/, '')}/${String(path || '').replace(/^\//, '')}`
}

const endpointFor = (config: any, type: string) => {
  const paths: Record<string, string> = {
    lote_guias: config.url_lote_guias || '/tissLoteGuias.asmx',
    status_protocolo: config.url_status_protocolo || '/tissSolicitacaoStatusProtocolo.asmx',
    status_autorizacao: config.url_status_autorizacao || '/tissSolicitacaoStatusAutorizacao.asmx',
    elegibilidade: config.url_verifica_elegibilidade || '/tissVerificaElegibilidade.asmx',
    recurso_glosa: config.url_recurso_glosa || '/tissRecursoGlosa.asmx',
  }
  return joinUrl(config.url_base || '', paths[type] || '')
}

const authHeaders = (config: any): Record<string, string> => {
  if (config.auth_type === 'BASIC' && config.login && config.senha) {
    return { Authorization: `Basic ${btoa(`${config.login}:${config.senha}`)}` }
  }
  if (config.auth_type === 'API_KEY' && config.api_key) return { 'X-API-Key': String(config.api_key) }
  return {}
}

const fetchSoap = async (endpoint: string, config: any, body: string) => {
  if (!/^https:\/\//i.test(endpoint)) throw httpError(400, 'Endpoint TISS inválido; use HTTPS.')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), Math.max(5, Number(config.timeout_segundos || 60)) * 1000)
  try {
    return await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '', ...authHeaders(config) },
      body,
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

const originXml = (config: any) => config.cnpj_prestador
  ? `<tiss:CNPJ>${escapeXml(config.cnpj_prestador)}</tiss:CNPJ>`
  : `<tiss:codigoPrestadorNaOperadora>${escapeXml(config.codigo_prestador_operadora || '')}</tiss:codigoPrestadorNaOperadora>`

const headerXml = (config: any, transactionType: string) => `
<tiss:cabecalho>
  <tiss:identificacaoTransacao>
    <tiss:tipoTransacao>${escapeXml(transactionType)}</tiss:tipoTransacao>
    <tiss:sequencialTransacao>${Date.now()}</tiss:sequencialTransacao>
    <tiss:dataRegistroTransacao>${new Date().toISOString().slice(0, 10)}</tiss:dataRegistroTransacao>
    <tiss:horaRegistroTransacao>${new Date().toTimeString().slice(0, 8)}</tiss:horaRegistroTransacao>
  </tiss:identificacaoTransacao>
  <tiss:origem><tiss:identificacaoPrestador>${originXml(config)}</tiss:identificacaoPrestador></tiss:origem>
  <tiss:destino><tiss:registroANS>${escapeXml(config.registro_ans_prestador || '')}</tiss:registroANS></tiss:destino>
  <tiss:Padrao>${escapeXml(config.versao_padrao || '4.02.00')}</tiss:Padrao>
</tiss:cabecalho>`

const soap = (content: string) => `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tiss="http://www.ans.gov.br/padroes/tiss/schemas">
  <soap:Header/><soap:Body>${content}</soap:Body>
</soap:Envelope>`

const safeXml = (xml: string) => {
  const value = String(xml || '')
  if (!value.trim()) throw httpError(400, 'XML não informado.')
  if (new TextEncoder().encode(value).byteLength > MAX_XML_BYTES) throw httpError(413, 'XML excede o limite de 5 MB.')
  return value
}

const logIntegration = async (admin: any, caller: any, convenioId: string, type: string, endpoint: string, status: number, success: boolean, requestBytes: number) => {
  // Não guardar XML/respostas completos: podem conter dados pessoais e assistenciais.
  const record = {
    convenio_id: convenioId,
    tipo: type,
    endpoint,
    request_body: JSON.stringify({ bytes: requestBytes, tenant_id: caller.tenantId }),
    response_body: '',
    status_code: status,
    success,
    created_at: new Date().toISOString(),
  }
  const { error } = await admin.from('integracao_logs').insert(record)
  if (error) console.warn('Falha ao gravar log sanitizado:', error.message)
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return json({ success: false, error: 'Método não permitido.' }, 405)

  const admin = createClient(
    Deno.env.get('SUPABASE_URL') || '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '',
    { auth: { autoRefreshToken: false, persistSession: false } },
  )

  try {
    const caller = await requireCaller(admin, req)
    const body = await req.json()
    const action = String(body?.acao || '')
    const convenioId = String(body?.convenio_id || '')

    if (action === 'obter_configuracao') {
      requireAdmin(caller)
      const config = await loadConfig(admin, caller, convenioId)
      return json({ success: true, data: sanitizeConfig(config) })
    }

    if (action === 'salvar_configuracao') {
      const data = await saveConfig(admin, caller, convenioId, body?.config || {})
      return json({ success: true, data })
    }

    const config = await loadConfig(admin, caller, convenioId)

    if (action === 'testar_conexao') {
      requireAdmin(caller)
      const endpoint = endpointFor(config, 'status_protocolo')
      const requestBody = soap(`<tiss:solicitacaoStatusProtocoloWS>${headerXml(config, 'SOLIC_STATUS_PROTOCOLO')}<tiss:solicitacaoStatusProtocolo><tiss:numeroProtocolo>TESTE_${Date.now()}</tiss:numeroProtocolo></tiss:solicitacaoStatusProtocolo></tiss:solicitacaoStatusProtocoloWS>`)
      const response = await fetchSoap(endpoint, config, requestBody)
      const responseText = await response.text()
      const validSoap = /numeroProtocolo|protocoloRecebimento|situacaoProtocolo|Fault/i.test(responseText)
      return json({ success: true, data: { ok: response.ok || validSoap, http_status: response.status, endpoint } })
    }

    if (action === 'enviar_lote') {
      const conciliacaoId = String(body?.conciliacao_id || '')
      const conciliacao = await requireConciliacao(admin, caller, conciliacaoId, convenioId)
      const xml = safeXml(body?.xml_content)
      const endpoint = endpointFor(config, 'lote_guias')
      const requestBody = soap(`<tiss:loteGuiasWS>${xml}</tiss:loteGuiasWS>`)
      const response = await fetchSoap(endpoint, config, requestBody)
      const responseText = await response.text()
      const protocolo = responseText.match(/<[^>]*numeroProtocolo[^>]*>(.*?)<\/[^>]*numeroProtocolo>/s)?.[1]?.trim() || ''

      await admin.from('conciliacoes').update({
        protocolo: protocolo || null,
        status: protocolo ? 'aguardando_processamento' : conciliacao.status,
        updated_at: new Date().toISOString(),
      }).eq('id', conciliacaoId).eq('tenant_id', caller.tenantId)

      await logIntegration(admin, caller, convenioId, 'ENVIO_LOTE_GUIAS', endpoint, response.status, response.ok, requestBody.length)
      return json({ success: true, data: { protocolo, http_status: response.status, enviado: response.ok } })
    }

    if (action === 'consultar_status_protocolo') {
      const numero = String(body?.numero_protocolo || '')
      if (!numero) throw httpError(400, 'Protocolo não informado.')
      const endpoint = endpointFor(config, 'status_protocolo')
      const requestBody = soap(`<tiss:solicitacaoStatusProtocoloWS>${headerXml(config, 'SOLIC_STATUS_PROTOCOLO')}<tiss:solicitacaoStatusProtocolo><tiss:numeroProtocolo>${escapeXml(numero)}</tiss:numeroProtocolo></tiss:solicitacaoStatusProtocolo></tiss:solicitacaoStatusProtocoloWS>`)
      const response = await fetchSoap(endpoint, config, requestBody)
      const text = await response.text()
      const situacao = text.match(/<[^>]*situacaoProtocolo[^>]*>(.*?)<\/[^>]*situacaoProtocolo>/s)?.[1]?.trim() || ''
      await logIntegration(admin, caller, convenioId, 'STATUS_PROTOCOLO', endpoint, response.status, response.ok, requestBody.length)
      return json({ success: true, data: { protocolo: numero, situacao, http_status: response.status } })
    }

    if (action === 'consultar_status_autorizacao') {
      const numeroGuia = String(body?.numero_guia_prestador || '')
      if (!numeroGuia) throw httpError(400, 'Número da guia não informado.')
      const registroAns = String(body?.registro_ans || config.registro_ans_prestador || '')
      const endpoint = endpointFor(config, 'status_autorizacao')
      const requestBody = soap(`<tiss:solicitacaoStatusAutorizacaoWS>${headerXml(config, 'SOLICITA_STATUS_AUTORIZACAO')}<tiss:solicitacaoStatusAutorizacao><tiss:identificacaoSolicitacao><tiss:registroANS>${escapeXml(registroAns)}</tiss:registroANS><tiss:numeroGuiaPrestador>${escapeXml(numeroGuia)}</tiss:numeroGuiaPrestador></tiss:identificacaoSolicitacao></tiss:solicitacaoStatusAutorizacao></tiss:solicitacaoStatusAutorizacaoWS>`)
      const response = await fetchSoap(endpoint, config, requestBody)
      const text = await response.text()
      const status = text.match(/<[^>]*situacaoAutorizacao[^>]*>(.*?)<\/[^>]*situacaoAutorizacao>/s)?.[1]?.trim() || ''
      return json({ success: true, data: { numeroGuia, status, http_status: response.status } })
    }

    if (action === 'verificar_elegibilidade') {
      const numeroCarteira = String(body?.numero_carteira || '')
      if (!numeroCarteira) throw httpError(400, 'Número da carteira não informado.')
      const endpoint = endpointFor(config, 'elegibilidade')
      const requestBody = soap(`<tiss:pedidoElegibilidadeWS>${headerXml(config, 'VERIFICA_ELEGIBILIDADE')}<tiss:pedidoElegibilidade><tiss:numeroCarteira>${escapeXml(numeroCarteira)}</tiss:numeroCarteira></tiss:pedidoElegibilidade></tiss:pedidoElegibilidadeWS>`)
      const response = await fetchSoap(endpoint, config, requestBody)
      const text = await response.text()
      const elegivelText = text.match(/<[^>]*elegivel[^>]*>(.*?)<\/[^>]*elegivel>/s)?.[1]?.trim().toLowerCase() || ''
      return json({ success: true, data: { numeroCarteira, elegivel: ['true', '1', 's', 'sim'].includes(elegivelText), http_status: response.status } })
    }

    if (action === 'enviar_recurso_glosa') {
      const conciliacaoId = String(body?.conciliacao_id || '')
      await requireConciliacao(admin, caller, conciliacaoId, convenioId)
      const xml = safeXml(body?.xml_content)
      const endpoint = endpointFor(config, 'recurso_glosa')
      const requestBody = soap(`<tiss:loteRecursoGlosaWS>${xml}</tiss:loteRecursoGlosaWS>`)
      const response = await fetchSoap(endpoint, config, requestBody)
      const text = await response.text()
      const protocolo = text.match(/<[^>]*numeroProtocoloRecurso[^>]*>(.*?)<\/[^>]*numeroProtocoloRecurso>/s)?.[1]?.trim() || ''

      await admin.from('recursos').update({
        protocolo: protocolo || null,
        status: protocolo ? 'enviado' : undefined,
        updated_at: new Date().toISOString(),
      }).eq('conciliacao_id', conciliacaoId)

      await logIntegration(admin, caller, convenioId, 'ENVIO_RECURSO_GLOSA', endpoint, response.status, response.ok, requestBody.length)
      return json({ success: true, data: { protocolo, http_status: response.status, enviado: response.ok } })
    }

    if (action === 'consultar_status_recurso') {
      const numero = String(body?.numero_protocolo || '')
      if (!numero) throw httpError(400, 'Protocolo do recurso não informado.')
      const endpoint = endpointFor(config, 'recurso_glosa')
      const requestBody = soap(`<tiss:solicitacaoStatusRecursoGlosaWS>${headerXml(config, 'SOLIC_STATUS_RECURSO_GLOSA')}<tiss:solicitacaoStatusProtocolo><tiss:numeroProtocolo>${escapeXml(numero)}</tiss:numeroProtocolo></tiss:solicitacaoStatusProtocolo></tiss:solicitacaoStatusRecursoGlosaWS>`)
      const response = await fetchSoap(endpoint, config, requestBody)
      const text = await response.text()
      const status = text.match(/<[^>]*situacaoRecurso[^>]*>(.*?)<\/[^>]*situacaoRecurso>/s)?.[1]?.trim() || ''
      return json({ success: true, data: { protocolo: numero, status, http_status: response.status } })
    }

    throw httpError(400, `Ação desconhecida: ${action}`)
  } catch (error) {
    const status = Number((error as any)?.status || 500)
    if (status >= 500) console.error('integracao-convenio:', error)
    return json({ success: false, error: (error as Error)?.message || 'Erro interno.' }, status)
  }
})
