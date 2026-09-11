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
  buildTissHeader,
  buildTissWebServiceEnvelope,
  configuredProviderCodes,
  escapeXml,
  extractXmlTag,
  orizonTransmissionKeyHash,
  providerIdentityXml,
  resolveProviderCodeByScope,
  withProviderCode,
} from '../_shared/tiss.ts'
import { requestStatusProtocol } from '../_shared/tissRequests.ts'
import { endpointFor, fetchTiss } from '../_shared/tissTransport.ts'
import {
  assertOrizonVersion,
  extractOrizonFault,
  extractOrizonGlosaReasons,
  isOrizonProvider,
  normalizeOrizonEnvironment,
  normalizeOrizonProtocolStatus,
  orizonCapability,
  orizonPresetConfig,
} from '../_shared/tissProviders/orizon.ts'

const ADMIN_ROLES = ['admin_grupo']
const trim = (value: unknown) => String(value ?? '').trim()
const nowIso = () => new Date().toISOString()

const serviceClient = () => {
  const url = Deno.env.get('SUPABASE_URL') || ''
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  if (!url || !serviceKey) throw new HttpError(500, 'Ambiente Supabase incompleto.')
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
}

async function loadConvenio(admin: any, tenantId: string, convenioId: string) {
  if (!convenioId) throw new HttpError(400, 'Convênio não informado.')
  const { data, error } = await admin.from('convenios')
    .select('id, tenant_id, nome, registro_ans, codigo_ans')
    .eq('id', convenioId).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Convênio não encontrado nesta organização.')
  return data
}

async function loadConfig(admin: any, tenantId: string, convenioId: string) {
  await loadConvenio(admin, tenantId, convenioId)
  const { data, error } = await admin.from('convenios_integracao').select('*').eq('convenio_id', convenioId).maybeSingle()
  if (error) throw error
  if (!data) throw new HttpError(404, 'Integração TISS ainda não configurada para este convênio.')
  if (!isOrizonProvider(data)) throw new HttpError(409, 'Este convênio não está configurado para o provider Orizon/Fature.')
  assertOrizonVersion(data.versao_padrao)
  return data
}

const safeProviderConfig = (config: any) => ({
  integration_provider: isOrizonProvider(config) ? 'ORIZON' : String(config?.integration_provider || 'DIRECT').toUpperCase(),
  integration_environment: normalizeOrizonEnvironment(config?.integration_environment),
  versao_padrao: config?.versao_padrao || '4.03.00',
  auth_type: String(config?.auth_type || 'BASIC').toUpperCase(),
  url_lote_guias: config?.url_lote_guias || '',
  url_status_protocolo: config?.url_status_protocolo || '',
  url_cancelamento: config?.url_cancelamento || '',
  url_comprovante: config?.url_comprovante || '',
  url_solicitacao_demonstrativo: config?.url_solicitacao_demonstrativo || '',
  url_recurso_glosa: config?.url_recurso_glosa || '',
  url_status_recurso_glosa: config?.url_status_recurso_glosa || '',
  url_documentos: config?.url_documentos || '',
  orizon_documentos_enabled: config?.orizon_documentos_enabled === true,
  prestador_codigos: configuredProviderCodes(config),
  login_configurado: Boolean(config?.login),
  chave_transmissao_configurada: Boolean(config?.senha),
  certificado_configurado: Boolean(config?.certificado_base64),
  capabilities: {
    lote_guias: orizonCapability(config, 'lote_guias'),
    status_protocolo: orizonCapability(config, 'status_protocolo'),
    cancelamento: orizonCapability(config, 'cancelamento'),
    comprovante: orizonCapability(config, 'comprovante'),
    demonstrativos: orizonCapability(config, 'solicitacao_demonstrativo'),
    recurso_glosa: orizonCapability(config, 'recurso_glosa'),
    status_recurso: orizonCapability(config, 'status_recurso_glosa'),
    documentos: orizonCapability(config, 'documentos'),
  },
})

const configForInput = (config: any, input: any) => {
  const explicit = trim(input?.codigo_prestador_operadora)
  if (explicit) return withProviderCode(config, explicit)
  const scope = trim(input?.escopo_prestador)
  if (scope) return withProviderCode(config, resolveProviderCodeByScope(config, scope))
  return config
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

async function configForGuide(admin: any, config: any, tenantId: string, convenioId: string, guideNumber: string, input: any) {
  if (trim(input?.codigo_prestador_operadora) || trim(input?.escopo_prestador)) return configForInput(config, input)
  const { data, error } = await admin.from('guias_tiss')
    .select('codigo_prestador_operadora, created_at')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('numero_guia_prestador', guideNumber)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  const code = trim(data?.codigo_prestador_operadora)
  return code ? withProviderCode(config, code) : config
}

const sanitizeProviderCodes = (value: unknown) => {
  const raw = Array.isArray(value) ? value : []
  if (raw.length > 20) throw new HttpError(400, 'Cadastre no máximo 20 códigos de prestador por convênio.')
  const normalized = configuredProviderCodes({ prestador_codigos: raw })
  if (raw.length && !normalized.length) throw new HttpError(400, 'Nenhum código de prestador válido foi informado.')
  return normalized.map((item) => ({
    codigo: item.codigo.slice(0, 40),
    escopo: trim(item.escopo).slice(0, 40).toUpperCase(),
    descricao: trim(item.descricao).slice(0, 120),
    ativo: true,
  }))
}

const requireNoOrizonFault = (response: Response, xml: string) => {
  const fault = extractOrizonFault(xml)
  if (fault) throw new HttpError(response.ok ? 422 : 502, `Orizon: ${fault.message}${fault.code ? ` (${fault.code})` : ''}.`)
  if (!response.ok) throw new HttpError(502, `Orizon respondeu HTTP ${response.status}.`)
}

const buildCancelGuide = (config: any, operatorAns: string, input: any) => {
  const provider = providerIdentityXml(config)
  const tipoGuia = trim(input?.tipo_guia)
  const guiaPrestador = trim(input?.numero_guia_prestador)
  const guiaOperadora = trim(input?.numero_guia_operadora)
  const protocolo = trim(input?.numero_protocolo)
  if (!tipoGuia || !guiaPrestador || !protocolo) {
    throw new HttpError(400, 'Informe tipo_guia, numero_guia_prestador e numero_protocolo para cancelamento.')
  }
  const header = buildTissHeader(config, operatorAns, 'CANCELA_GUIA')
  const bodyXml = `<tiss:dadosPrestador>${provider.xml}</tiss:dadosPrestador><tiss:tipoCancelamento><tiss:tipoCancelamentoGuia><tiss:tipoGuia>${escapeXml(tipoGuia)}</tiss:tipoGuia><tiss:numeroGuiaPrestador>${escapeXml(guiaPrestador)}</tiss:numeroGuiaPrestador>${guiaOperadora ? `<tiss:numeroGuiaOperadora>${escapeXml(guiaOperadora)}</tiss:numeroGuiaOperadora>` : ''}<tiss:numeroProtocolo>${escapeXml(protocolo)}</tiss:numeroProtocolo></tiss:tipoCancelamentoGuia></tiss:tipoCancelamento>`
  return buildTissWebServiceEnvelope({
    wrapper: 'cancelaGuiaWS',
    bodyElement: 'cancelaGuia',
    bodyXml,
    bodyValues: [...provider.values, tipoGuia, guiaPrestador, ...(guiaOperadora ? [guiaOperadora] : []), protocolo],
    header,
  })
}

const buildReceiptRequest = (config: any, input: any) => {
  const login = trim(config?.login)
  if (!login || !config?.senha) throw new HttpError(400, 'Comprovantes Orizon exigem Login Web Services e Chave de Transmissão configurados.')
  const protocolo = trim(input?.numero_protocolo)
  const relatorio = trim(input?.tipo_relatorio || 'Protocolo')
  const allowed = ['Capa_Lote', 'Lista_Guias', 'Protocolo']
  if (!protocolo) throw new HttpError(400, 'Número do protocolo não informado.')
  if (!allowed.includes(relatorio)) throw new HttpError(400, 'tipo_relatorio deve ser Capa_Lote, Lista_Guias ou Protocolo.')
  const password = orizonTransmissionKeyHash(config.senha)
  return `<?xml version="1.0" encoding="utf-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:oriz="Orizon.wsGeraPDF"><soapenv:Header/><soapenv:Body><oriz:GerarProtocolo><oriz:protocolo><oriz:Usuario>${escapeXml(login)}</oriz:Usuario><oriz:Senha>${password}</oriz:Senha><oriz:Relatorio>${escapeXml(relatorio)}</oriz:Relatorio><oriz:NumeroProtocolo>${escapeXml(protocolo)}</oriz:NumeroProtocolo></oriz:protocolo></oriz:GerarProtocolo></soapenv:Body></soapenv:Envelope>`
}

const DOCUMENT_TYPES_402_REQUIRING_SIGNATURE = new Set(['2', '3', '4', '5', '10', '12', '13', '17'])
const documentSignatureRequirement = (version: string, type: unknown) => {
  if (version === '4.03.00') return { required: true, policy: 'XMLDSIG/XAdES enveloped' }
  return {
    required: DOCUMENT_TYPES_402_REQUIRING_SIGNATURE.has(String(type || '').replace(/^0+/, '') || '0'),
    policy: 'Tabela 81 TISS 4.02.00',
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeadersForRequest(req) })
  try {
    assertAllowedOrigin(req)
    if (req.method !== 'POST') throw new HttpError(405, 'Método não permitido.')
    const admin = serviceClient()
    const { profile } = await requireActiveProfile(req, admin)
    const body = await req.json().catch(() => ({}))
    const action = trim(body?.acao)
    const convenioId = trim(body?.convenio_id)

    if (action === 'obter_preset') {
      requireRole(profile, ADMIN_ROLES)
      const version = assertOrizonVersion(body?.versao_padrao || '4.03.00')
      const environment = normalizeOrizonEnvironment(body?.ambiente)
      return jsonResponse({ success: true, data: orizonPresetConfig(version, environment) }, 200, req)
    }

    if (action === 'aplicar_preset') {
      requireRole(profile, ADMIN_ROLES)
      await loadConvenio(admin, profile.tenant_id, convenioId)
      const version = assertOrizonVersion(body?.versao_padrao || '4.03.00')
      const environment = normalizeOrizonEnvironment(body?.ambiente)
      const preset = orizonPresetConfig(version, environment)
      const { data: current, error: currentError } = await admin.from('convenios_integracao').select('*').eq('convenio_id', convenioId).maybeSingle()
      if (currentError) throw currentError
      const payload = {
        ...preset,
        convenio_id: convenioId,
        auth_type: current?.auth_type || 'BASIC',
        orizon_documentos_enabled: body?.documentos_enabled === true,
        updated_at: nowIso(),
      }
      const query = current
        ? admin.from('convenios_integracao').update(payload).eq('id', current.id)
        : admin.from('convenios_integracao').insert(payload)
      const { data, error } = await query.select('*').single()
      if (error) throw error
      return jsonResponse({ success: true, data: safeProviderConfig(data) }, 200, req)
    }

    if (action === 'usar_integracao_direta') {
      requireRole(profile, ADMIN_ROLES)
      await loadConvenio(admin, profile.tenant_id, convenioId)
      const { data: current, error: currentError } = await admin.from('convenios_integracao')
        .select('id, integration_provider, url_base, url_lote_guias, url_solicitacao_demonstrativo, url_recurso_glosa, updated_at')
        .eq('convenio_id', convenioId)
        .maybeSingle()
      if (currentError) throw currentError
      if (!current || !isOrizonProvider(current)) {
        return jsonResponse({ success: true, data: { integration_provider: 'DIRECT', unchanged: true } }, 200, req)
      }
      const { data: updated, error } = await admin.from('convenios_integracao').update({
        integration_provider: 'DIRECT',
        integration_environment: 'PRODUCTION',
        orizon_documentos_enabled: false,
        url_base: '',
        url_lote_guias: null,
        url_status_protocolo: null,
        url_cancelamento: null,
        url_comprovante: null,
        url_solicitacao_demonstrativo: null,
        url_recurso_glosa: null,
        url_status_recurso_glosa: null,
        url_documentos: null,
        updated_at: nowIso(),
      })
        .eq('id', current.id)
        .eq('updated_at', current.updated_at)
        .select('id')
        .maybeSingle()
      if (error) throw error
      if (!updated) throw new HttpError(409, 'A configuração de integração mudou durante a operação. Atualize a tela antes de trocar o provider.')
      return jsonResponse({ success: true, data: { integration_provider: 'DIRECT' } }, 200, req)
    }

    if (action === 'obter_provider') {
      requireRole(profile, ADMIN_ROLES)
      const config = await loadConfig(admin, profile.tenant_id, convenioId)
      return jsonResponse({ success: true, data: safeProviderConfig(config) }, 200, req)
    }

    if (action === 'salvar_prestador_codigos') {
      requireRole(profile, ADMIN_ROLES)
      const config = await loadConfig(admin, profile.tenant_id, convenioId)
      const codes = sanitizeProviderCodes(body?.prestador_codigos)
      const { data, error } = await admin.from('convenios_integracao').update({
        prestador_codigos: codes,
        codigo_prestador_operadora: codes.length === 1 ? codes[0].codigo : null,
        updated_at: nowIso(),
      }).eq('id', config.id).select('*').single()
      if (error) throw error
      return jsonResponse({ success: true, data: safeProviderConfig(data) }, 200, req)
    }

    if (action === 'consultar_status_protocolo') {
      const protocolo = trim(body?.numero_protocolo)
      if (!protocolo) throw new HttpError(400, 'Protocolo não informado.')
      const convenio = await loadConvenio(admin, profile.tenant_id, convenioId)
      const baseConfig = await loadConfig(admin, profile.tenant_id, convenioId)
      const config = await configForProtocol(admin, baseConfig, profile.tenant_id, convenioId, protocolo, body)
      const operatorAns = trim(convenio.registro_ans || convenio.codigo_ans)
      const xml = requestStatusProtocol(config, operatorAns, protocolo)
      const endpoint = endpointFor(config, 'status_protocolo')
      const response = await fetchTiss(endpoint, config, xml)
      const responseXml = await response.text()
      requireNoOrizonFault(response, responseXml)
      const rawStatus = extractXmlTag(responseXml, 'statusProtocolo') || extractXmlTag(responseXml, 'situacaoProtocolo')
      const status = normalizeOrizonProtocolStatus(rawStatus)
      return jsonResponse({ success: true, data: {
        protocolo,
        http_status: response.status,
        situacao: status.code,
        situacao_label: status.label,
        terminal: status.terminal,
        sucesso: status.success,
        motivos_glosa: extractOrizonGlosaReasons(responseXml),
      } }, 200, req)
    }

    if (action === 'cancelar_guia') {
      requireRole(profile, ADMIN_ROLES)
      const convenio = await loadConvenio(admin, profile.tenant_id, convenioId)
      const baseConfig = await loadConfig(admin, profile.tenant_id, convenioId)
      const guideNumber = trim(body?.numero_guia_prestador)
      const config = await configForGuide(admin, baseConfig, profile.tenant_id, convenioId, guideNumber, body)
      const operatorAns = trim(convenio.registro_ans || convenio.codigo_ans)
      const xml = buildCancelGuide(config, operatorAns, body)
      const endpoint = endpointFor(config, 'cancelamento')
      const response = await fetchTiss(endpoint, config, xml)
      const responseXml = await response.text()
      requireNoOrizonFault(response, responseXml)
      return jsonResponse({ success: true, data: {
        endpoint,
        http_status: response.status,
        numero_protocolo: extractXmlTag(responseXml, 'numeroProtocolo'),
        status_cancelamento: extractXmlTag(responseXml, 'statusCancelamento') || extractXmlTag(responseXml, 'situacaoGuia'),
      } }, 200, req)
    }

    if (action === 'solicitar_comprovante') {
      requireRole(profile, ADMIN_ROLES)
      const config = await loadConfig(admin, profile.tenant_id, convenioId)
      const xml = buildReceiptRequest(config, body)
      const endpoint = endpointFor(config, 'comprovante')
      const response = await fetchTiss(endpoint, config, xml)
      const responseXml = await response.text()
      requireNoOrizonFault(response, responseXml)
      const status = extractXmlTag(responseXml, 'Status')
      return jsonResponse({ success: true, data: {
        endpoint,
        http_status: response.status,
        numero_protocolo: extractXmlTag(responseXml, 'NumeroProtocolo'),
        status,
        imagem_base64: status === '1' ? extractXmlTag(responseXml, 'Imagem') : '',
      } }, 200, req)
    }

    if (action === 'validar_envio_documento') {
      requireRole(profile, ADMIN_ROLES)
      const config = await loadConfig(admin, profile.tenant_id, convenioId)
      if (!config.orizon_documentos_enabled) throw new HttpError(409, 'Envio de Documento não foi habilitado para esta operadora na Orizon.')
      const requirement = documentSignatureRequirement(String(config.versao_padrao), body?.tipo_documento)
      return jsonResponse({ success: true, data: {
        versao_tiss: config.versao_padrao,
        endpoint: endpointFor(config, 'documentos'),
        assinatura_digital_obrigatoria: requirement.required,
        politica_assinatura: requirement.policy,
        certificado_configurado: Boolean(config.certificado_base64),
        envio_habilitado: false,
        motivo: requirement.required
          ? 'O envio somente será liberado após o assinador XAdES validar certificado, SigningTime, cadeia ICP-Brasil e assinatura enveloped.'
          : 'Estrutura do documento validada; transmissão ficará bloqueada até o módulo de assinatura/validação estar concluído e homologado.',
      } }, 200, req)
    }

    throw new HttpError(400, 'Ação Orizon inválida.')
  } catch (error) {
    return errorResponse(error, req)
  }
})