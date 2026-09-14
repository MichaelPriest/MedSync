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
import { requestDemonstrative, requestStatusProtocol } from '../_shared/tissRequests.ts'
import { loadEffectiveIntegrationConfig } from '../_shared/tissCredentials.ts'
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

const safeErrorMessage = (error: unknown) => {
  const message = error instanceof Error ? error.message : String(error || 'Demonstrativo de análise indisponível.')
  return trim(message).slice(0, 500) || 'Demonstrativo de análise indisponível.'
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

  const config = await loadEffectiveIntegrationConfig({ admin, tenantId, convenioId, unidadeId })
  if (config.ativo === false) throw new HttpError(409, `A integração TISS está desativada para a unidade ${unidade.nome}.`)

  const { data: association, error: associationError } = await admin
    .from('convenios_unidades')
    .select('codigo_prestador')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .eq('unidade_id', unidadeId)
    .maybeSingle()
  if (associationError) throw associationError

  const configuredCodes = configuredProviderCodes(config)
  const overrideCode = trim(config?.codigo_prestador_operadora)
  const associationCode = trim(association?.codigo_prestador)
  const providerKey = (value: unknown) => digits(value).replace(/^0+(?=\d)/, '')
  let scopedConfig = config
  let identitySource = config._config_scope === 'UNIT' ? 'configuracao_unidade' : 'configuracao_convenio'

  if (overrideCode) {
    scopedConfig = withProviderCode(config, overrideCode)
    identitySource = config._config_scope === 'UNIT' ? 'configuracao_unidade' : 'configuracao_convenio'
  } else if (associationCode) {
    const canonicalCode = configuredCodes.find((item) => providerKey(item.codigo) === providerKey(associationCode))?.codigo || associationCode
    scopedConfig = withProviderCode(config, canonicalCode)
    identitySource = canonicalCode !== associationCode ? 'unidade_convenio_codigo_canonico' : 'unidade_convenio'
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

  const recognizable = /<[^>]*(Envelope|Fault|situacaoProtocolo|statusProtocolo|protocolo|demonstrativo)[^>]*>/i.test(xml)
  if (!response.ok && !recognizable) {
    throw new HttpError(502, `Operadora respondeu HTTP ${response.status} sem XML TISS/SOAP reconhecível.`)
  }

  const hasFault = /<(?:[A-Za-z_][\w.-]*:)?Fault\b/i.test(xml)
  if (hasFault) {
    const fault = first(xml, ['faultstring', 'Text', 'mensagemErro', 'descricaoErro']) || `SOAP Fault HTTP ${response.status}`
    throw new HttpError(502, `WebService da operadora recusou a consulta: ${fault.slice(0, 500)}`)
  }
}

type GuideSummary = {
  numero_guia_prestador: string | null
  numero_guia_operadora: string | null
  numero_carteira: string | null
  valor_informado: number
  valor_processado: number
  valor_liberado: number
  valor_glosa: number
}

const extractGuideSummaries = (xml: string): GuideSummary[] => {
  const candidates = blocks(xml, ['relacaoGuias', 'dadosGuia', 'guiasTISS', 'guia'])
  const unique = new Map<string, GuideSummary>()

  for (const candidate of candidates) {
    const providerGuide = first(candidate, ['numeroGuiaPrestador', 'numeroGuiaOrigem'])
    const operatorGuide = first(candidate, ['numeroGuiaOperadora'])
    const card = first(candidate, ['numeroCarteira', 'carteiraBeneficiario'])
    const informed = money(first(candidate, ['valorInformadoGuia', 'valorTotalInformadoGuia', 'valorInformado']))
    const processed = money(first(candidate, ['valorProcessadoGuia', 'valorTotalProcessadoGuia', 'valorProcessado']))
    const released = money(first(candidate, ['valorLiberadoGuia', 'valorTotalLiberadoGuia', 'valorLiberado']))
    const denied = money(first(candidate, ['valorGlosaGuia', 'valorTotalGlosaGuia', 'valorGlosa']))

    if (!providerGuide && !operatorGuide && !informed && !processed && !released && !denied) continue

    const key = `${compact(providerGuide)}|${compact(operatorGuide)}` || `${unique.size}`
    const summary: GuideSummary = {
      numero_guia_prestador: providerGuide || null,
      numero_guia_operadora: operatorGuide || null,
      numero_carteira: card || null,
      valor_informado: informed,
      valor_processado: processed,
      valor_liberado: released,
      valor_glosa: denied,
    }
    const previous = unique.get(key)
    if (!previous) {
      unique.set(key, summary)
      continue
    }
    const richness = (item: GuideSummary) => Object.values(item).filter((value) => value !== null && value !== '' && value !== 0).length
    if (richness(summary) > richness(previous)) unique.set(key, summary)
  }

  return [...unique.values()].slice(0, 200)
}

const sumGuides = (guides: GuideSummary[], field: keyof Pick<GuideSummary, 'valor_informado' | 'valor_processado' | 'valor_liberado' | 'valor_glosa'>) => Number(
  guides.reduce((total, guide) => total + Number(guide[field] || 0), 0).toFixed(2),
)

const parseAnalysisDemonstrative = (xml: string, requestedProtocol: string, informedLot: string) => {
  const scopes = blocks(xml, ['demonstrativoAnaliseConta'])
  if (!scopes.length) {
    return {
      disponivel: false,
      situacao: first(xml, ['situacaoDemonstrativo', 'situacaoDemonstrativoRetorno', 'statusDemonstrativo']) || null,
      numero_demonstrativo: first(xml, ['numeroDemonstrativoAnaliseConta', 'numeroDemonstrativo']) || null,
      protocolo: null,
      numero_lote: null,
      guias: [] as GuideSummary[],
      quantidade_guias: 0,
      totais: { valor_informado: 0, valor_processado: 0, valor_liberado: 0, valor_glosa: 0 },
      correspondencia: { protocolo: null as boolean | null, lote: null as boolean | null },
    }
  }

  const scope = scopes[0]
  const protocolBlocks = blocks(scope, ['dadosProtocolo', 'relacaoProtocolos'])
  const requested = normalizeProtocol(requestedProtocol)
  const target = protocolBlocks.find((item) => normalizeProtocol(first(item, ['numeroProtocolo', 'numeroProtocoloPrestador'])) === requested) || scope
  const responseProtocol = first(target, ['numeroProtocolo', 'numeroProtocoloPrestador']) || first(scope, ['numeroProtocolo', 'numeroProtocoloPrestador'])
  const returnedLot = first(target, ['numeroLotePrestador', 'numeroLote']) || first(scope, ['numeroLotePrestador', 'numeroLote'])
  const guides = extractGuideSummaries(target)
  const explicitInformed = money(first(target, ['valorInformadoGeral', 'valorInformadoProtocolo', 'valorTotalInformado', 'valorInformado']))
  const explicitProcessed = money(first(target, ['valorProcessadoGeral', 'valorProcessadoProtocolo', 'valorTotalProcessado', 'valorProcessado']))
  const explicitReleased = money(first(target, ['valorLiberadoGeral', 'valorLiberadoProtocolo', 'valorTotalLiberado', 'valorLiberado']))
  const explicitDenied = money(first(target, ['valorGlosaGeral', 'valorGlosaProtocolo', 'valorTotalGlosa', 'valorGlosa']))

  return {
    disponivel: true,
    situacao: null,
    numero_demonstrativo: first(scope, ['numeroDemonstrativoAnaliseConta', 'numeroDemonstrativo']) || null,
    protocolo: responseProtocol || null,
    numero_lote: returnedLot || null,
    guias: guides,
    quantidade_guias: guides.length || guideCount(target),
    totais: {
      valor_informado: explicitInformed || sumGuides(guides, 'valor_informado'),
      valor_processado: explicitProcessed || sumGuides(guides, 'valor_processado'),
      valor_liberado: explicitReleased || sumGuides(guides, 'valor_liberado'),
      valor_glosa: explicitDenied || sumGuides(guides, 'valor_glosa'),
    },
    correspondencia: {
      protocolo: responseProtocol ? normalizeProtocol(responseProtocol) === normalizeProtocol(requestedProtocol) : null,
      lote: returnedLot ? lotReference(returnedLot) === lotReference(informedLot) : null,
    },
  }
}

const fetchAnalysisEnrichment = async ({
  provider,
  config,
  operatorAns,
  protocol,
  informedLot,
}: {
  provider: string
  config: any
  operatorAns: string
  protocol: string
  informedLot: string
}) => {
  try {
    const request = requestDemonstrative(config, operatorAns, { tipo: 'ANALISE_CONTA', protocolos: [protocol] })
    const endpoint = endpointFor(config, 'solicitacao_demonstrativo')
    const response = await fetchTiss(endpoint, config, request.xml)
    const xml = await response.text()
    requireProviderSuccess(provider, response, xml)
    const parsed = parseAnalysisDemonstrative(xml, protocol, informedLot)
    return {
      consultado: true,
      http_status: response.status,
      ...parsed,
      erro: null,
    }
  } catch (error) {
    return {
      consultado: true,
      disponivel: false,
      http_status: null,
      situacao: null,
      numero_demonstrativo: null,
      protocolo: null,
      numero_lote: null,
      guias: [] as GuideSummary[],
      quantidade_guias: 0,
      totais: { valor_informado: 0, valor_processado: 0, valor_liberado: 0, valor_glosa: 0 },
      correspondencia: { protocolo: null as boolean | null, lote: null as boolean | null },
      erro: safeErrorMessage(error),
    }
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
    const returnedLotStatus = first(detail, ['numeroLotePrestador', 'numeroLote'])
    const statusCode = first(detail, ['statusProtocolo', 'situacaoProtocolo']) || first(xml, ['statusProtocolo'])
    const status = context.provider === 'ORIZON'
      ? normalizeOrizonProtocolStatus(statusCode)
      : normalizeTissProtocolStatus(statusCode)
    const statusInformedValue = money(first(detail, ['valorInformadoProtocolo', 'valorInformadoLote', 'valorInformado']))
    const protocolDate = validDate(first(detail, ['dataProtocolo', 'dataRecebimento', 'dataRegistroTransacao']))
    const chosenProviderCode = trim(context.config?._codigo_prestador_resolvido || context.config?.codigo_prestador_operadora)
    const statusProtocolMatches = actualResponseProtocol
      ? normalizeProtocol(actualResponseProtocol) === normalizeProtocol(protocol)
      : null
    const statusLotMatches = returnedLotStatus
      ? lotReference(returnedLotStatus) === lotReference(informedLot)
      : null

    const analysis = statusProtocolMatches === false
      ? {
          consultado: false,
          disponivel: false,
          http_status: null,
          situacao: null,
          numero_demonstrativo: null,
          protocolo: null,
          numero_lote: null,
          guias: [] as GuideSummary[],
          quantidade_guias: 0,
          totais: { valor_informado: 0, valor_processado: 0, valor_liberado: 0, valor_glosa: 0 },
          correspondencia: { protocolo: null as boolean | null, lote: null as boolean | null },
          erro: 'Demonstrativo de análise não consultado porque o protocolo retornado divergiu do solicitado.',
        }
      : await fetchAnalysisEnrichment({
          provider: context.provider,
          config: context.config,
          operatorAns,
          protocol,
          informedLot,
        })

    const returnedLot = analysis.numero_lote || returnedLotStatus
    const protocolMatches = analysis.correspondencia.protocolo ?? statusProtocolMatches
    const lotMatches = analysis.correspondencia.lote ?? statusLotMatches
    const informedValue = analysis.totais.valor_informado || statusInformedValue
    const quantity = analysis.quantidade_guias || guideCount(detail)
    const enriched = Boolean(analysis.disponivel && (analysis.quantidade_guias || analysis.totais.valor_informado || analysis.numero_lote))

    return jsonResponse({
      success: true,
      data: {
        encontrado: Boolean(returnedLot || statusCode || actualResponseProtocol || analysis.disponivel),
        origem: enriched ? 'STATUS_PROTOCOLO_TISS+DEMONSTRATIVO_ANALISE_CONTA' : 'STATUS_PROTOCOLO_TISS',
        somente_leitura: true,
        provider_tecnico: context.provider,
        http_status: response.status,
        versao_tiss: trim(context.config?.versao_padrao) || TISS_DEFAULT_VERSION,
        registro_ans: operatorAns,
        unidade_id: unidadeId,
        integracao_escopo: context.config?._config_scope || 'DEFAULT',
        integracao_herdada_padrao: Boolean(context.config?._inherited_from_default),
        protocolo: analysis.protocolo || responseProtocol,
        numero_lote: returnedLot || null,
        status_protocolo: status.code || null,
        status_label: status.label,
        data_protocolo: protocolDate,
        valor_apresentado: informedValue > 0 ? informedValue : null,
        quantidade_guias: quantity,
        guias: analysis.guias,
        analise_conta: {
          consultada: analysis.consultado,
          disponivel: analysis.disponivel,
          http_status: analysis.http_status,
          numero_demonstrativo: analysis.numero_demonstrativo,
          situacao: analysis.situacao,
          valor_informado: analysis.totais.valor_informado || null,
          valor_processado: analysis.totais.valor_processado || null,
          valor_liberado: analysis.totais.valor_liberado || null,
          valor_glosa: analysis.totais.valor_glosa || null,
          erro: analysis.erro,
        },
        codigo_prestador_operadora: chosenProviderCode || null,
        identidade_origem: context.identitySource,
        correspondencia: {
          protocolo: protocolMatches,
          lote: lotMatches,
        },
        pagamento_materializavel: false,
        aviso_financeiro: 'Status de protocolo e demonstrativo de análise de conta não são evidência de pagamento. Nenhum valor pago, glosa ou conciliação foi alterado por esta consulta.',
      },
    }, 200, req)
  } catch (error) {
    return errorResponse(error, req)
  }
})
