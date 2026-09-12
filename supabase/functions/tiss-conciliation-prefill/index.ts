import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'
import {
  assertAllowedOrigin,
  corsHeadersForRequest,
  errorResponse,
  HttpError,
  jsonResponse,
  requireActiveProfile,
} from '../_shared/auth.ts'
import {
  configuredProviderCodes,
  TISS_DEFAULT_VERSION,
  withProviderCode,
} from '../_shared/tiss.ts'
import { endpointFor, fetchTiss } from '../_shared/tissTransport.ts'
import { requestStatusProtocol } from '../_shared/tissRequests.ts'
import { resolveSharedIntegrationCredentials } from '../_shared/tissCredentials.ts'
import { normalizeTissProtocolStatus } from '../_shared/tissDomains.ts'
import {
  extractOrizonFault,
  isOrizonProvider,
  normalizeOrizonProtocolStatus,
} from '../_shared/tissProviders/orizon.ts'

const trim = (value: unknown) => String(value ?? '').trim()
const digits = (value: unknown) => trim(value).replace(/\D/g, '')

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
const tagRegex = (tag: string, global = false) => new RegExp(
  `<(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\b[^>]*>([\\s\\S]*?)<\\/(?:[A-Za-z_][\\w.-]*:)?${escapeRegex(tag)}\\s*>`,
  global ? 'gi' : 'i',
)

const decodeXml = (value: unknown) => String(value ?? '')
  .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
  .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCodePoint(Number.parseInt(code, 16)))
  .replace(/&amp;/g, '&')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'")
  .trim()

const first = (xml: string, tags: string[]) => {
  for (const tag of tags) {
    const match = String(xml || '').match(tagRegex(tag))
    if (match?.[1] !== undefined) return decodeXml(match[1].replace(/<[^>]+>/g, ''))
  }
  return ''
}

const blocks = (xml: string, tags: string[]) => {
  const result: string[] = []
  for (const tag of tags) {
    const regex = tagRegex(tag, true)
    let match: RegExpExecArray | null
    while ((match = regex.exec(String(xml || ''))) !== null) {
      result.push(match[1])
      if (match.index === regex.lastIndex) regex.lastIndex += 1
    }
  }
  return result
}

const money = (value: unknown) => {
  const raw = trim(value)
  if (!raw) return 0
  const normalized = raw.includes(',') && raw.includes('.')
    ? raw.replace(/\./g, '').replace(',', '.')
    : raw.replace(',', '.')
  const parsed = Number(normalized)
  return Number.isFinite(parsed) ? parsed : 0
}

const compact = (value: unknown) => trim(value)
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, '')

const normalizeProtocol = (value: unknown) => {
  const source = compact(value)
  if (!source) return ''
  return /^\d+$/.test(source) ? source.replace(/^0+(?=\d)/, '') : source
}

const lotReference = (value: unknown) => {
  let source = compact(value)
  if (!source) return ''
  for (const prefix of ['PRONTOSOCORRO', 'AMBULATORIAL', 'INTERNACAO', 'EXAMES', 'EXAME', 'AMB', 'INT', 'EXA', 'PS']) {
    if (source.startsWith(prefix) && source.length > prefix.length) {
      source = source.slice(prefix.length)
      break
    }
  }
  return /^\d+$/.test(source) ? source.replace(/^0+(?=\d)/, '') : source
}

const validDate = (value: unknown) => {
  const text = trim(value).slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null
}

async function loadContext(admin: any, tenantId: string, convenioId: string, unidadeId: string) {
  if (!convenioId) throw new HttpError(400, 'Convênio não informado.')
  if (!unidadeId) throw new HttpError(400, 'Unidade não informada.')

  const [{ data: convenio, error: convenioError }, { data: unidade, error: unidadeError }] = await Promise.all([
    admin.from('convenios')
      .select('id, nome, registro_ans, codigo_ans')
      .eq('tenant_id', tenantId)
      .eq('id', convenioId)
      .maybeSingle(),
    admin.from('unidades')
      .select('id, nome')
      .eq('tenant_id', tenantId)
      .eq('id', unidadeId)
      .maybeSingle(),
  ])
  if (convenioError) throw convenioError
  if (unidadeError) throw unidadeError
  if (!convenio) throw new HttpError(404, 'Convênio não encontrado nesta organização.')
  if (!unidade) throw new HttpError(404, 'Unidade não encontrada nesta organização.')

  const { data: storedConfig, error: configError } = await admin
    .from('convenios_integracao')
    .select('*')
    .eq('convenio_id', convenioId)
    .maybeSingle()
  if (configError) throw configError
  if (!storedConfig) throw new HttpError(409, 'Este convênio ainda não possui WebService TISS configurado.')

  const config = await resolveSharedIntegrationCredentials(admin, storedConfig)
  if (config.ativo === false) throw new HttpError(409, 'A integração TISS deste convênio está desativada.')

  const { data: association, error: associationError } = await admin
    .from('convenios_unidades')
    .select('codigo_prestador')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('unidade_id', unidadeId)
    .maybeSingle()
  if (associationError) throw associationError

  const configuredCodes = configuredProviderCodes(config)
  const unitCode = trim(association?.codigo_prestador)
  const globalCode = trim(config?.codigo_prestador_operadora)
  const providerKey = (value: unknown) => digits(value).replace(/^0+(?=\d)/, '')
  let scopedConfig = config
  let identitySource = 'configuracao_convenio'

  if (unitCode) {
    const canonicalUnitCode = globalCode && providerKey(globalCode) === providerKey(unitCode)
      ? globalCode
      : unitCode
    scopedConfig = withProviderCode(config, canonicalUnitCode)
    identitySource = canonicalUnitCode !== unitCode ? 'unidade_convenio_codigo_canonico' : 'unidade_convenio'
  } else if (configuredCodes.length === 1) {
    scopedConfig = withProviderCode(config, configuredCodes[0].codigo)
    identitySource = 'codigo_unico_configurado'
  } else if (configuredCodes.length > 1) {
    throw new HttpError(409, 'A unidade selecionada não possui código de prestador determinístico para este convênio. Configure o código antes da consulta.')
  }

  return {
    convenio,
    unidade,
    config: scopedConfig,
    identitySource,
    provider: isOrizonProvider(scopedConfig) ? 'ORIZON' : 'DIRECT',
  }
}

const selectProtocolDetail = (xml: string, requestedProtocol: string) => {
  const details = blocks(xml, ['detalheLote'])
  const requested = normalizeProtocol(requestedProtocol)
  if (!details.length) return xml
  const exact = details.find((detail) => normalizeProtocol(first(detail, ['numeroProtocolo', 'numeroProtocoloPrestador'])) === requested)
  return exact || details[0]
}

const guideCount = (xml: string) => {
  const numbers = new Set<string>()
  const regex = tagRegex('numeroGuiaPrestador', true)
  let match: RegExpExecArray | null
  while ((match = regex.exec(String(xml || ''))) !== null) {
    const value = decodeXml(match[1].replace(/<[^>]+>/g, ''))
    if (value) numbers.add(value)
    if (match.index === regex.lastIndex) regex.lastIndex += 1
  }
  if (numbers.size) return numbers.size
  const guideBlocks = blocks(xml, ['guiasTISS'])
  return guideBlocks.length
}

const requireProviderSuccess = (provider: string, response: Response, xml: string) => {
  if (provider === 'ORIZON') {
    const fault = extractOrizonFault(xml)
    if (fault) {
      throw new HttpError(
        response.ok ? 422 : 502,
        `Orizon/Fature recusou a consulta: ${fault.message}${fault.code ? ` (${fault.code})` : ''}.`,
      )
    }
  }

  const recognizable = /<[^>]*(Envelope|Fault|situacaoProtocolo|statusProtocolo|protocolo)[^>]*>/i.test(xml)
  if (!response.ok && !recognizable) {
    throw new HttpError(502, `Operadora respondeu HTTP ${response.status} sem XML TISS/SOAP reconhecível.`)
  }

  const hasFault = /<(?:[A-Za-z_][\w.-]*:)?Fault\b/i.test(xml)
  if (hasFault) {
    const fault = first(xml, ['faultstring', 'Text', 'mensagemErro', 'descricaoErro']) || `SOAP Fault HTTP ${response.status}`
    throw new HttpError(502, `WebService da operadora recusou a consulta: ${fault.slice(0, 500)}`)
  }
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

  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } })

  try {
    const { profile } = await requireActiveProfile(req, admin)
    const body = await req.json().catch(() => ({}))
    const convenioId = trim(body?.convenio_id)
    const unidadeId = trim(body?.unidade_id)
    const protocol = trim(body?.numero_protocolo)
    const informedLot = trim(body?.numero_lote)

    if (!protocol) throw new HttpError(400, 'Informe o protocolo para consultar o WebService.')
    if (!informedLot) throw new HttpError(400, 'Informe a pré-nota/lote para validar a correspondência.')

    const context = await loadContext(admin, profile.tenant_id, convenioId, unidadeId)
    const operatorAns = digits(context.convenio.registro_ans || context.convenio.codigo_ans)
    if (!operatorAns) throw new HttpError(409, 'O convênio não possui registro ANS válido para consulta TISS.')

    const endpoint = endpointFor(context.config, 'status_protocolo')
    const requestXml = requestStatusProtocol(context.config, operatorAns, protocol)
    const response = await fetchTiss(endpoint, context.config, requestXml)
    const xml = await response.text()
    requireProviderSuccess(context.provider, response, xml)

    const detail = selectProtocolDetail(xml, protocol)
    const actualResponseProtocol = first(detail, ['numeroProtocolo', 'numeroProtocoloPrestador'])
    const responseProtocol = actualResponseProtocol || protocol
    const returnedLot = first(detail, ['numeroLotePrestador', 'numeroLote'])
    const statusCode = first(detail, ['statusProtocolo', 'situacaoProtocolo']) || first(xml, ['statusProtocolo'])
    const status = context.provider === 'ORIZON'
      ? normalizeOrizonProtocolStatus(statusCode)
      : normalizeTissProtocolStatus(statusCode)
    const informedValue = money(first(detail, ['valorInformadoProtocolo', 'valorInformadoLote', 'valorInformado']))
    const protocolDate = validDate(first(detail, ['dataProtocolo', 'dataRecebimento', 'dataRegistroTransacao']))
    const chosenProviderCode = trim(context.config?._codigo_prestador_resolvido || context.config?.codigo_prestador_operadora)
    const protocolMatches = actualResponseProtocol
      ? normalizeProtocol(actualResponseProtocol) === normalizeProtocol(protocol)
      : null
    const lotMatches = returnedLot
      ? lotReference(returnedLot) === lotReference(informedLot)
      : null

    return jsonResponse({
      success: true,
      data: {
        encontrado: Boolean(returnedLot || statusCode || actualResponseProtocol),
        origem: 'STATUS_PROTOCOLO_TISS',
        somente_leitura: true,
        provider_tecnico: context.provider,
        http_status: response.status,
        versao_tiss: trim(context.config?.versao_padrao) || TISS_DEFAULT_VERSION,
        registro_ans: operatorAns,
        protocolo: responseProtocol,
        numero_lote: returnedLot || null,
        status_protocolo: status.code || null,
        status_label: status.label,
        data_protocolo: protocolDate,
        valor_apresentado: informedValue > 0 ? informedValue : null,
        quantidade_guias: guideCount(detail),
        codigo_prestador_operadora: chosenProviderCode || null,
        identidade_origem: context.identitySource,
        correspondencia: {
          protocolo: protocolMatches,
          lote: lotMatches,
        },
        pagamento_materializavel: false,
        aviso_financeiro: 'Status de protocolo não é evidência de pagamento. Nenhum valor pago, glosa ou conciliação foi alterado por esta consulta.',
      },
    }, 200, req)
  } catch (error) {
    return errorResponse(error, req)
  }
})