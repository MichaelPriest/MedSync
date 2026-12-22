import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'
import { HttpError } from '../_shared/auth.ts'
import {
  assertTissVersion,
  configuredProviderCodes,
  detectTissMessageType,
  extractXmlTag,
  TISS_DEFAULT_VERSION,
  withProviderCode,
} from '../_shared/tiss.ts'
import { endpointFor, fetchTiss } from '../_shared/tissTransport.ts'
import { requestDemonstrative, requestStatusProtocol, requestStatusResource } from '../_shared/tissRequests.ts'
import { persistIncomingXml } from '../_shared/tissQueue.ts'
import { ensureAutoConciliationsFromXml } from '../_shared/tissAutoConciliation.ts'
import { loadEffectiveIntegrationConfig } from '../_shared/tissCredentials.ts'
import { summarizeTissSync, TISS_SYNC_STAGE_ORDER } from '../_shared/tissSyncOrchestration.ts'
import { monitorClinicalAuthorizations } from '../_shared/tissClinicalAuthorizationMonitor.ts'

const nowIso = () => new Date().toISOString()
const trim = (value: unknown) => String(value ?? '').trim()
const digits = (value: unknown) => String(value || '').replace(/\D/g, '')
const asArray = (value: unknown) => Array.isArray(value) ? value : []
const asNumber = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0
const providerKey = (value: unknown) => digits(value).replace(/^0+/, '') || digits(value)
const validUuid = (value: unknown) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(trim(value))

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
})

const shouldRun = (config: any) => {
  if (!config?.sincronizacao_automatica || config?.ativo === false) return false
  const interval = Math.max(15, Number(config?.intervalo_sincronizacao_minutos || 60)) * 60_000
  const last = config?.ultima_sincronizacao_em ? Date.parse(config.ultima_sincronizacao_em) : 0
  return !last || !Number.isFinite(last) || Date.now() - last >= interval
}

const requireSoap = (response: Response, text: string) => {
  const recognizable = /<[^>]*(Envelope|Fault|mensagemTISS|demonstrativo|situacao|protocolo)[^>]*>/i.test(text)
  if (!response.ok && !recognizable) throw new HttpError(502, `Operadora respondeu HTTP ${response.status} sem XML TISS/SOAP reconhecível.`)
  return recognizable
}

async function verifyKey(admin: any, req: Request) {
  const key = trim(req.headers.get('x-medsync-sync-key'))
  if (!key) throw new HttpError(401, 'Chave interna de sincronização ausente.')
  const { data, error } = await admin.rpc('verify_tiss_sync_key', { p_key: key })
  if (error || data !== true) throw new HttpError(403, 'Chave interna de sincronização inválida.')
  return key
}

type ProcessorRuntime = { supabaseUrl: string; serviceRoleKey: string; syncKey: string }
type ProcessQueueResult = { status: 'processado' | 'ja_processado' | 'revisao' | 'ignorado' | 'processando' | 'erro'; erro?: string }

async function processQueuedReturn(
  queued: any,
  runtime: ProcessorRuntime,
  { allow = true, allowedConciliationIds = [] }: { allow?: boolean; allowedConciliationIds?: string[] } = {},
): Promise<ProcessQueueResult> {
  if (!queued?.id) return { status: 'erro', erro: 'Mensagem TISS não foi persistida para processamento.' }
  if (!allow) return { status: 'revisao' }
  const currentStatus = trim(queued.status_processamento)
  if (currentStatus === 'processado') return { status: 'ja_processado' }
  if (currentStatus === 'ignorado') return { status: 'ignorado' }
  if (currentStatus === 'processando') return { status: 'processando' }
  const endpoint = `${runtime.supabaseUrl.replace(/\/$/, '')}/functions/v1/processar-tiss-retorno`
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${runtime.serviceRoleKey}`, apikey: runtime.serviceRoleKey, 'x-medsync-sync-key': runtime.syncKey },
    body: JSON.stringify({
      mensagem_id: queued.id,
      ...(allowedConciliationIds.length ? { conciliacao_ids_permitidas: allowedConciliationIds } : {}),
    }),
  })
  const text = await response.text()
  let payload: any = null
  try { payload = text ? JSON.parse(text) : null } catch { payload = null }
  if (response.ok && payload?.success) return { status: 'processado' }
  const message = trim(payload?.error || text || `HTTP ${response.status}`).slice(0, 1500)
  if (response.status === 409 && /já processad|processamento|capturada por outro/i.test(message)) return { status: 'ja_processado' }
  if ([401, 403].includes(response.status) || response.status >= 500) throw new HttpError(502, `Falha interna ao processar retorno TISS automaticamente: ${message}`)
  return { status: 'erro', erro: message || 'Falha operacional no processamento automático do retorno TISS.' }
}

const configForCode = (config: any, code: string) => code ? withProviderCode(config, code) : config
const scheduledObservationScope = (config: any, unidadeId: string, operation: string, ...target: string[]) =>
  config?._storage_observation_dedupe === true
    ? [unidadeId, trim(config?._codigo_prestador_resolvido || config?.codigo_prestador_operadora || config?.codigo_prestador_corpo), operation, ...target]
    : null
const paymentEvidence = (row: any) => {
  const provisional = Boolean(row?.metadata?.pagamento_confirmado_usuario?.aguardando_demonstrativo)
  if (provisional) return false
  return Boolean(
    trim(row?.data_pagamento_realizada) ||
    asArray(row?.historico_pagamentos).length ||
    asArray(row?.metadata?.historico_pagamentos).length ||
    asArray(row?.metadata?.demonstrativos_pagamento).length
  )
}

const autoMetadata = (result: any, unidadeId: string) => ({
  coleta_automatica: true,
  unidade_id: unidadeId,
  auto_conciliacao: {
    criadas: Number(result?.criadas || 0), existentes: Number(result?.existentes || 0),
    conciliacoes: asArray(result?.conciliacoes).map((item: any) => ({ id: item?.id || null, criada: Boolean(item?.criada), protocolo: item?.protocolo || null, lote: item?.lote || null })),
    revisao: asArray(result?.revisao).map((item: any) => ({ protocolo: item?.protocolo || null, lote: item?.lote || null, motivo: trim(item?.motivo).slice(0, 500) })),
  },
})

const safeAutoConciliation = async (admin: any, convenio: any, config: any, unidadeId: string, xml: string, expectedType = '') => {
  try {
    return await ensureAutoConciliationsFromXml({
      admin,
      tenantId: convenio.tenant_id,
      convenioId: convenio.id,
      unidadeId,
      providerCode: trim(config._codigo_prestador_resolvido || config.codigo_prestador_operadora),
      expectedType,
      xml,
    })
  } catch (error) {
    return { conciliacoes: [], criadas: 0, existentes: 0, revisao: [{ motivo: error instanceof Error ? error.message : `Falha ao preparar conciliação automática da unidade ${unidadeId}.` }] }
  }
}

async function diagnoseStatusProtocols(admin: any, config: any, convenio: any, unidadeId: string) {
  const requestedProtocols = [...new Set(asArray(config?._requested_protocols).map(trim).filter(Boolean))].slice(0, 30)
  if (!requestedProtocols.length) throw new HttpError(400, 'Informe ao menos um protocolo para o diagnóstico de status.')

  const { data, error } = await admin.from('conciliacoes')
    .select('protocolo, codigo_prestador_operadora')
    .eq('tenant_id', convenio.tenant_id)
    .eq('convenio_id', convenio.id)
    .eq('unidade_id', unidadeId)
    .in('protocolo', requestedProtocols)
    .limit(30)
  if (error) throw error

  const mappings = configuredProviderCodes(config)
  const canonicalByKey = new Map(mappings.map((item) => [providerKey(item.codigo), item.codigo]))
  const results: any[] = []
  for (const row of data || []) {
    const protocol = trim(row.protocolo)
    if (!protocol) continue
    const rawCode = trim(row.codigo_prestador_operadora)
    const code = providerKey(rawCode) ? (canonicalByKey.get(providerKey(rawCode)) || rawCode) : (mappings.length === 1 ? mappings[0].codigo : '')
    const scopedConfig = configForCode(config, code)
    const endpoint = endpointFor(scopedConfig, 'status_protocolo')
    const xml = requestStatusProtocol(scopedConfig, digits(convenio.registro_ans || convenio.codigo_ans), protocol)
    const response = await fetchTiss(endpoint, scopedConfig, xml)
    const text = await response.text()
    requireSoap(response, text)
    const queued = await persistIncomingXml({
      admin,
      tenantId: convenio.tenant_id,
      convenioId: convenio.id,
      requestProtocol: protocol,
      expectedType: 'STATUS_PROTOCOLO',
      endpoint,
      httpStatus: response.status,
      requestedVersion: scopedConfig.versao_padrao || TISS_DEFAULT_VERSION,
      xml: text,
      origem: 'webservice',
      metadataExtra: {
        registro_teste: true,
        diagnostico_status_protocolo: true,
        unidade_id: unidadeId,
      },
    })
    results.push({
      protocolo: protocol,
      http_status: response.status,
      mensagem_id: queued?.id || null,
      duplicada: Boolean(queued?.duplicate),
    })
  }
  return {
    unidade_id: unidadeId,
    protocolos_solicitados: requestedProtocols,
    respostas: results,
  }
}


async function diagnoseDemonstrativeOnStatusEndpoint(admin: any, config: any, convenio: any, unidadeId: string) {
  const requestedProtocols = [...new Set(asArray(config?._requested_protocols).map(trim).filter(Boolean))].slice(0, 30)
  if (!requestedProtocols.length) throw new HttpError(400, 'Informe ao menos um protocolo para o diagnóstico de demonstrativo.')

  const { data, error } = await admin.from('conciliacoes')
    .select('protocolo, codigo_prestador_operadora')
    .eq('tenant_id', convenio.tenant_id)
    .eq('convenio_id', convenio.id)
    .eq('unidade_id', unidadeId)
    .in('protocolo', requestedProtocols)
    .limit(30)
  if (error) throw error
  if (!data?.length) throw new HttpError(404, 'Nenhum dos protocolos informados pertence à unidade/convênio selecionados.')

  const mappings = configuredProviderCodes(config)
  const canonicalByKey = new Map(mappings.map((item) => [providerKey(item.codigo), item.codigo]))
  const first = data[0]
  const rawCode = trim(first.codigo_prestador_operadora)
  const code = providerKey(rawCode) ? (canonicalByKey.get(providerKey(rawCode)) || rawCode) : (mappings.length === 1 ? mappings[0].codigo : '')
  const scopedConfig = configForCode(config, code)
  const protocols = [...new Set((data || []).map((row: any) => trim(row.protocolo)).filter(Boolean))]
  const request = requestDemonstrative(scopedConfig, digits(convenio.registro_ans || convenio.codigo_ans), {
    tipo: 'ANALISE_CONTA',
    protocolos: protocols,
  })
  const endpoint = endpointFor(scopedConfig, 'status_protocolo')
  const response = await fetchTiss(endpoint, scopedConfig, request.xml)
  const text = await response.text()

  const html = /^\s*<!?html\b|<html\b/i.test(text)
  const soap = /<(?:[\w.-]+:)?Envelope\b|<(?:[\w.-]+:)?Fault\b/i.test(text)
  const messageType = detectTissMessageType(text)

  return {
    unidade_id: unidadeId,
    endpoint_testado: endpoint,
    protocolos_solicitados: protocols,
    http_status: response.status,
    content_type: response.headers.get('content-type') || null,
    resposta_html: html,
    resposta_soap: soap,
    tipo_mensagem_detectado: messageType,
    fault: trim(extractXmlTag(text, 'faultstring') || extractXmlTag(text, 'faultcode')).slice(0, 500) || null,
    mensagem_erro: trim(extractXmlTag(text, 'mensagemErro') || extractXmlTag(text, 'descricaoGlosa')).slice(0, 500) || null,
    situacao_demonstrativo: trim(extractXmlTag(text, 'situacaoDemonstrativoRetorno')).slice(0, 200) || null,
    numero_protocolo_retorno: trim(extractXmlTag(text, 'numeroProtocolo')).slice(0, 100) || null,
    contem_demonstrativo_analise: /demonstrativoAnaliseConta|demonstrativoAnalise\b/i.test(text),
    contem_demonstrativo_pagamento: /demonstrativoPagamento\b/i.test(text),
    corpo_bytes: new TextEncoder().encode(text).length,
    persistido: false,
  }
}

async function syncAnalysis(admin: any, config: any, convenio: any, unidadeId: string, runtime: ProcessorRuntime) {
  const { data: concs, error } = await admin.from('conciliacoes')
    .select('id, protocolo, status, codigo_prestador_operadora')
    .eq('tenant_id', convenio.tenant_id).eq('convenio_id', convenio.id).eq('unidade_id', unidadeId)
    .not('protocolo', 'is', null).not('status', 'in', '(cancelada,quitada)')
    .order('updated_at', { ascending: false }).limit(120)
  if (error) throw error
  const mappings = configuredProviderCodes(config)
  const canonicalByKey = new Map(mappings.map((item) => [providerKey(item.codigo), item.codigo]))
  const grouped = new Map<string, Set<string>>()
  const requestedProtocols = new Set(asArray(config?._requested_protocols).map(trim).filter(Boolean))
  let semCodigo = 0
  for (const row of concs || []) {
    const protocol = trim(row.protocolo)
    if (!protocol) continue
    if (requestedProtocols.size && !requestedProtocols.has(protocol)) continue
    const rawCode = trim(row.codigo_prestador_operadora)
    const code = providerKey(rawCode) ? (canonicalByKey.get(providerKey(rawCode)) || rawCode) : ''
    if (!code && mappings.length > 1) { semCodigo += 1; continue }
    const group = grouped.get(code) || new Set<string>()
    group.add(protocol); grouped.set(code, group)
  }
  let requests = 0; let messages = 0; let created = 0; let review = 0; let processed = 0; let errors = 0; let awaiting = 0
  let statusFallbackRequests = 0; let statusFallbackProcessed = 0; let statusFallbackErrors = 0; let statusFallbackMessages = 0
  const operatorAns = digits(convenio.registro_ans || convenio.codigo_ans)
  const portoFamily = new Set(['000582', '312126', '417491']).has(operatorAns)
  for (const [code, protocolSet] of grouped.entries()) {
    const scopedConfig = configForCode(config, code)
    const protocols = [...protocolSet]
    for (let offset = 0; offset < protocols.length; offset += 30) {
      const batch = protocols.slice(offset, offset + 30)
      const request = requestDemonstrative(scopedConfig, operatorAns, { tipo: 'ANALISE_CONTA', protocolos: batch })
      const endpoint = endpointFor(scopedConfig, 'solicitacao_demonstrativo')
      const response = await fetchTiss(endpoint, scopedConfig, request.xml)
      const text = await response.text(); requireSoap(response, text)
      const auto = await safeAutoConciliation(admin, convenio, scopedConfig, unidadeId, text, request.expectedType)
      const reviewCount = asArray(auto.revisao).length
      const demonstrativeEmpty = !/(?:demonstrativoAnaliseConta|situacaoDemonstrativoRetorno|mensagemErro)\b/i.test(text)
      const portoEmptyWithFallback = portoFamily && demonstrativeEmpty
      const effectiveReviewCount = portoEmptyWithFallback ? 0 : reviewCount
      const linkedId = auto.conciliacoes.length === 1 ? auto.conciliacoes[0].id : null
      const queued = await persistIncomingXml({
        admin, tenantId: convenio.tenant_id, convenioId: convenio.id, conciliacaoId: linkedId,
        requestProtocol: request.requestProtocol, expectedType: request.expectedType, endpoint, httpStatus: response.status,
        requestedVersion: scopedConfig.versao_padrao || TISS_DEFAULT_VERSION, xml: text, origem: 'webservice', metadataExtra: autoMetadata(auto, unidadeId),
        observationScope: scheduledObservationScope(scopedConfig, unidadeId, 'analise_conta', ...[...batch].sort()),
      })
      const processing = await processQueuedReturn(queued, runtime, { allow: effectiveReviewCount === 0 })
      requests += 1; created += Number(auto.criadas || 0); review += effectiveReviewCount
      if (!queued?.duplicate) messages += 1
      if (processing.status === 'processado') processed += 1
      if (processing.status === 'revisao' && !portoEmptyWithFallback) awaiting += 1
      if (processing.status === 'erro') errors += 1
      if (portoFamily && demonstrativeEmpty) {
        for (const protocol of batch) {
          try {
            const statusEndpoint = endpointFor(scopedConfig, 'status_protocolo')
            const statusXml = requestStatusProtocol(scopedConfig, operatorAns, protocol)
            const statusResponse = await fetchTiss(statusEndpoint, scopedConfig, statusXml)
            const statusText = await statusResponse.text()
            requireSoap(statusResponse, statusText)
            const statusQueued = await persistIncomingXml({
              admin,
              tenantId: convenio.tenant_id,
              convenioId: convenio.id,
              conciliacaoId: null,
              requestProtocol: protocol,
              expectedType: 'STATUS_PROTOCOLO',
              endpoint: statusEndpoint,
              httpStatus: statusResponse.status,
              requestedVersion: scopedConfig.versao_padrao || TISS_DEFAULT_VERSION,
              xml: statusText,
              origem: 'webservice',
              observationScope: scheduledObservationScope(scopedConfig, unidadeId, 'status_protocolo', protocol),
              metadataExtra: {
                coleta_automatica: true,
                unidade_id: unidadeId,
                porto_status_fallback: true,
                demonstrativo_vazio_mensagem_id: queued?.id || null,
              },
            })
            const statusProcessing = await processQueuedReturn(statusQueued, runtime)
            statusFallbackRequests += 1
            if (!statusQueued?.duplicate) statusFallbackMessages += 1
            if (statusProcessing.status === 'processado' || statusProcessing.status === 'ja_processado') statusFallbackProcessed += 1
            if (statusProcessing.status === 'erro') statusFallbackErrors += 1
          } catch (statusError) {
            statusFallbackRequests += 1
            statusFallbackErrors += 1
            console.warn('Falha no fallback Porto via status do protocolo:', statusError)
          }
        }
      }
    }
  }
  return {
    unidade_id: unidadeId,
    requisicoes: requests,
    mensagens: messages,
    grupos_prestador: grouped.size,
    ignorados_sem_codigo: semCodigo,
    conciliacoes_criadas: created,
    itens_revisao_auto_conciliacao: review,
    mensagens_aguardando_revisao: awaiting,
    processadas_automaticamente: processed + statusFallbackProcessed,
    erros_processamento_automatico: errors + statusFallbackErrors,
    fallback_status_protocolo: {
      habilitado: portoFamily,
      requisicoes: statusFallbackRequests,
      mensagens: statusFallbackMessages,
      processadas: statusFallbackProcessed,
      erros: statusFallbackErrors,
    },
  }
}

const competenceFromDate = (value: unknown) => {
  const text = trim(value)
  const match = text.match(/^(\d{4})-(\d{2})/)
  return match ? `${match[1]}-${match[2]}` : ''
}

async function paymentTargets(admin: any, config: any, convenio: any, unidadeId: string) {
  const requestedConciliations = new Set(asArray(config?._requested_payment_conciliation_ids).map(trim).filter(validUuid))
  const requestedCompetencies = [...new Set(
    asArray(config?._requested_payment_competencies)
      .map(trim)
      .filter((value) => /^\d{4}-\d{2}$/.test(value)),
  )]
  const requestedDates = [...new Set(
    asArray(config?._requested_payment_dates)
      .map(trim)
      .filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value)),
  )]
  const { data, error } = await admin.from('conciliacoes')
    .select('id, data_pagamento, data_competencia, data_pagamento_realizada, historico_pagamentos, metadata, valor_cobrado, valor_pago, valor_glosa, status, codigo_prestador_operadora')
    .eq('tenant_id', convenio.tenant_id).eq('convenio_id', convenio.id).eq('unidade_id', unidadeId)
    .not('status', 'in', '(cancelada,quitada)').order('data_pagamento', { ascending: false, nullsFirst: false }).limit(300)
  if (error) throw error
  const mappings = configuredProviderCodes(config)
  const canonicalByKey = new Map(mappings.map((item) => [providerKey(item.codigo), item.codigo]))
  const grouped = new Map<string, Set<string>>()
  let semCodigo = 0
  for (const row of data || []) {
    if (requestedConciliations.size && !requestedConciliations.has(trim(row.id))) continue
    const expected = Math.max(0, asNumber(row.valor_cobrado) - Math.max(0, asNumber(row.valor_glosa)))
    if (paymentEvidence(row) && expected > 0 && asNumber(row.valor_pago) + 0.005 >= expected) continue
    const rawCode = trim(row.codigo_prestador_operadora)
    const code = providerKey(rawCode) ? (canonicalByKey.get(providerKey(rawCode)) || rawCode) : ''
    if (!code && mappings.length > 1) { semCodigo += 1; continue }
    const rowCompetence = competenceFromDate(row.data_pagamento) || competenceFromDate(row.data_competencia)
    const periods = requestedDates.length
      ? requestedDates.map((value) => `D:${value}`)
      : requestedCompetencies.length
        ? requestedCompetencies.map((value) => `C:${value}`)
        : rowCompetence
          ? [`C:${rowCompetence}`]
          : []
    if (!periods.length) continue
    const set = grouped.get(code) || new Set<string>()
    for (const period of periods) set.add(period)
    grouped.set(code, set)
  }
  if (!grouped.size) {
    const fallbackCode = mappings.length === 1 ? mappings[0].codigo : ''
    if (mappings.length <= 1) grouped.set(fallbackCode, new Set([`C:${new Date().toISOString().slice(0, 7)}`]))
  }
  return { grouped, semCodigo }
}

async function syncPayments(admin: any, config: any, convenio: any, unidadeId: string, runtime: ProcessorRuntime) {
  const paymentType = trim(config.tipo_demonstrativo_pagamento_auto)
  if (!paymentType) return { unidade_id: unidadeId, requisicoes: 0, mensagens: 0, processadas_automaticamente: 0, detalhe: 'tipo de demonstrativo de pagamento não configurado' }
  if (!['1', '3'].includes(paymentType)) throw new Error('Tipo automático de demonstrativo inválido. Use 1 (pagamento) ou 3 (pagamento odontológico), conforme Tabela 53 ANS.')
  const paymentKind = paymentType === '3' ? 'PAGAMENTO_ODONTOLOGICO' : 'PAGAMENTO'
  const targets = await paymentTargets(admin, config, convenio, unidadeId)
  let requests = 0; let messages = 0; let created = 0; let review = 0; let processed = 0; let errors = 0; let awaiting = 0
  const requestedCompetencies: string[] = []
  for (const [code, competenceSet] of targets.grouped.entries()) {
    const scopedConfig = configForCode(config, code)
    for (const period of [...competenceSet].sort().slice(-8)) {
      const paymentDate = period.startsWith('D:') ? period.slice(2) : ''
      const competence = period.startsWith('C:') ? period.slice(2) : ''
      requestedCompetencies.push(`${code || 'prestador'}:${paymentDate ? `data:${paymentDate}` : `competencia:${competence}`}`)
      const request = requestDemonstrative(scopedConfig, digits(convenio.registro_ans || convenio.codigo_ans), {
        tipo: paymentKind,
        tipo_demonstrativo: paymentType,
        ...(paymentDate ? { data_pagamento: paymentDate } : { competencia: competence }),
      })
      const endpoint = endpointFor(scopedConfig, 'solicitacao_demonstrativo')
      const response = await fetchTiss(endpoint, scopedConfig, request.xml)
      const text = await response.text(); requireSoap(response, text)
      const auto = await safeAutoConciliation(admin, convenio, scopedConfig, unidadeId, text, request.expectedType)
      const reviewCount = asArray(auto.revisao).length
      const scopedPaymentConciliationIds = asArray(config?._requested_payment_conciliation_ids).map(trim).filter(validUuid)
      const effectiveReviewCount = scopedPaymentConciliationIds.length ? 0 : reviewCount
      const linkedId = auto.conciliacoes.length === 1 ? auto.conciliacoes[0].id : null
      const queued = await persistIncomingXml({
        admin, tenantId: convenio.tenant_id, convenioId: convenio.id, conciliacaoId: linkedId,
        expectedType: request.expectedType, endpoint, httpStatus: response.status,
        requestedVersion: scopedConfig.versao_padrao || TISS_DEFAULT_VERSION, xml: text, origem: 'webservice',
        observationScope: scheduledObservationScope(scopedConfig, unidadeId, 'pagamento', paymentKind, period),
        metadataExtra: {
          ...autoMetadata(auto, unidadeId),
          ...(paymentDate ? { data_pagamento_solicitada: paymentDate } : { competencia_solicitada: competence }),
        },
      })
      const processing = await processQueuedReturn(queued, runtime, {
        allow: effectiveReviewCount === 0,
        allowedConciliationIds: scopedPaymentConciliationIds,
      })
      requests += 1; created += Number(auto.criadas || 0); review += effectiveReviewCount
      if (!queued?.duplicate) messages += 1
      if (processing.status === 'processado') processed += 1
      if (processing.status === 'revisao') awaiting += 1
      if (processing.status === 'erro') errors += 1
    }
  }
  return { unidade_id: unidadeId, requisicoes: requests, mensagens: messages, competencias: requestedCompetencies, grupos_prestador: targets.grouped.size, ignorados_sem_codigo: targets.semCodigo, tipo_demonstrativo: paymentType, tipo: paymentKind, conciliacoes_criadas: created, itens_revisao_auto_conciliacao: review, mensagens_aguardando_revisao: awaiting, processadas_automaticamente: processed, erros_processamento_automatico: errors }
}

async function syncResources(admin: any, config: any, convenio: any, unidadeId: string, runtime: ProcessorRuntime) {
  const { data: resources, error } = await admin.from('recursos')
    .select('id, conciliacao_id, numero_protocolo, status, updated_at, conciliacoes!inner(id, convenio_id, unidade_id, codigo_prestador_operadora)')
    .eq('tenant_id', convenio.tenant_id).eq('conciliacoes.convenio_id', convenio.id).eq('conciliacoes.unidade_id', unidadeId)
    .not('numero_protocolo', 'is', null).not('status', 'in', '(deferido,indeferido,cancelado)')
    .order('updated_at', { ascending: false }).limit(100)
  if (error) throw error
  const mappings = configuredProviderCodes(config)
  const canonicalByKey = new Map(mappings.map((item) => [providerKey(item.codigo), item.codigo]))
  const unique = new Map<string, { conciliacaoId: string | null; code: string }>()
  let semCodigo = 0
  for (const row of resources || []) {
    const protocol = trim(row.numero_protocolo)
    if (!protocol || unique.has(protocol)) continue
    const conciliation = Array.isArray(row.conciliacoes) ? row.conciliacoes[0] : row.conciliacoes
    const rawCode = trim(conciliation?.codigo_prestador_operadora)
    const code = providerKey(rawCode) ? (canonicalByKey.get(providerKey(rawCode)) || rawCode) : ''
    if (!code && mappings.length > 1) { semCodigo += 1; continue }
    unique.set(protocol, { conciliacaoId: trim(row.conciliacao_id) || null, code })
  }
  let requests = 0; let messages = 0; let processed = 0; let errors = 0
  for (const [protocol, item] of [...unique.entries()].slice(0, 50)) {
    const scopedConfig = configForCode(config, item.code)
    const endpoint = endpointFor(scopedConfig, 'status_recurso_glosa')
    const xml = requestStatusResource(scopedConfig, digits(convenio.registro_ans || convenio.codigo_ans), protocol)
    const response = await fetchTiss(endpoint, scopedConfig, xml)
    const text = await response.text(); requireSoap(response, text)
    const queued = await persistIncomingXml({
      admin, tenantId: convenio.tenant_id, convenioId: convenio.id, conciliacaoId: item.conciliacaoId,
      requestProtocol: protocol, expectedType: 'STATUS_RECURSO_GLOSA', endpoint, httpStatus: response.status,
      requestedVersion: scopedConfig.versao_padrao || TISS_DEFAULT_VERSION, xml: text, origem: 'webservice',
      metadataExtra: { coleta_automatica: true, unidade_id: unidadeId },
    })
    const processing = await processQueuedReturn(queued, runtime)
    requests += 1
    if (!queued?.duplicate) messages += 1
    if (processing.status === 'processado') processed += 1
    if (processing.status === 'erro') errors += 1
  }
  return { unidade_id: unidadeId, requisicoes: requests, mensagens: messages, ignorados_sem_codigo: semCodigo, processadas_automaticamente: processed, erros_processamento_automatico: errors }
}

async function persistSyncState(admin: any, config: any, payload: Record<string, unknown>) {
  const unitConfigId = trim(config?._unit_config_id)
  if (unitConfigId) {
    const { error } = await admin.from('convenios_integracao_unidades').update(payload).eq('id', unitConfigId)
    if (error) throw error
    return
  }
  const { error } = await admin.from('convenios_integracao').update(payload).eq('id', config.id)
  if (error) throw error
}

async function runConfig(admin: any, config: any, convenio: any, unidadeId: string, runtime: ProcessorRuntime) {
  assertTissVersion(config.versao_padrao || TISS_DEFAULT_VERSION)
  const types = asArray(config.tipos_demonstrativos).map((item) => String(item))
  const details: Record<string, any> = { unidade_id: unidadeId, unidade_nome: config._unidade_nome || null, config_scope: config._config_scope || 'DEFAULT' }
  const stages = [
    { key: 'analise_conta', enabled: types.includes('ANALISE_CONTA'), run: () => syncAnalysis(admin, config, convenio, unidadeId, runtime) },
    { key: 'pagamento', enabled: types.includes('PAGAMENTO') || types.includes('PAGAMENTO_ODONTOLOGICO'), run: () => syncPayments(admin, config, convenio, unidadeId, runtime) },
    { key: 'recurso_glosa', enabled: types.includes('RETORNO_RECURSO_GLOSA'), run: () => syncResources(admin, config, convenio, unidadeId, runtime) },
  ].sort((a, b) => TISS_SYNC_STAGE_ORDER.indexOf(a.key as any) - TISS_SYNC_STAGE_ORDER.indexOf(b.key as any))

  for (const stage of stages) {
    if (!stage.enabled) continue
    details[stage.key] = await stage.run()
  }

  const summary = summarizeTissSync(details)
  const persistedDetails = { ...details, resumo_sincronizacao: summary }
  await persistSyncState(admin, config, {
    ultima_sincronizacao_em: nowIso(),
    ultima_sincronizacao_status: summary.status,
    ultima_sincronizacao_detalhes: persistedDetails,
    updated_at: nowIso(),
  })
  return { convenio_id: convenio.id, unidade_id: unidadeId, unidade_nome: config._unidade_nome || null, configuracao: config._config_scope || 'DEFAULT', nome: convenio.nome, status: summary.status, detalhes: persistedDetails }
}

async function unitsForConvenio(admin: any, convenio: any) {
  const units = new Set<string>()
  const [{ data: overrides, error: overrideError }, { data: conciliacoes, error: concError }] = await Promise.all([
    admin.from('convenios_integracao_unidades')
      .select('unidade_id')
      .eq('tenant_id', convenio.tenant_id)
      .eq('convenio_id', convenio.id)
      .limit(5000),
    admin.from('conciliacoes')
      .select('unidade_id')
      .eq('tenant_id', convenio.tenant_id)
      .eq('convenio_id', convenio.id)
      .limit(5000),
  ])
  if (overrideError) throw overrideError
  if (concError) throw concError
  for (const row of overrides || []) if (trim(row.unidade_id)) units.add(trim(row.unidade_id))
  for (const row of conciliacoes || []) if (trim(row.unidade_id)) units.add(trim(row.unidade_id))
  return [...units]
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ success: false, error: 'Método não permitido.' }, 405)
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
  try {
    if (!supabaseUrl || !serviceRoleKey) throw new HttpError(500, 'Configuração interna do Supabase indisponível.')
    const syncKey = await verifyKey(admin, req)
    const runtime: ProcessorRuntime = { supabaseUrl, serviceRoleKey, syncKey }
    const body = await req.json().catch(() => ({}))
    const requestedConvenios = [...new Set(asArray(body?.convenio_ids).map(trim).filter(validUuid))].slice(0, 10)
    const requestedUnidades = [...new Set(asArray(body?.unidade_ids).map(trim).filter(validUuid))].slice(0, 30)
    const requestedProtocols = [...new Set(asArray(body?.protocolos).map(trim).filter(Boolean))].slice(0, 30)
    const requestedContractProviderCode = trim(body?.codigo_prestador_corpo)
    const requestedPaymentConciliations = [...new Set(asArray(body?.conciliacao_ids_pagamento).map(trim).filter(validUuid))].slice(0, 200)
    const requestedPaymentCompetencies = [...new Set(
      asArray(body?.competencias_pagamento).map(trim).filter((value) => /^\d{4}-\d{2}$/.test(value))
    )].slice(0, 24)
    const requestedPaymentDates = [...new Set(
      asArray(body?.datas_pagamento).map(trim).filter((value) => /^\d{4}-\d{2}-\d{2}$/.test(value))
    )].slice(0, 31)
    const requestedMessageIds = [...new Set(asArray(body?.mensagem_ids_reprocessar).map(trim).filter(validUuid))].slice(0, 50)
    if (requestedMessageIds.length) {
      const { data: queuedMessages, error: queuedError } = await admin.from('tiss_mensagens_recebidas')
        .select('id,status_processamento')
        .in('id', requestedMessageIds)
      if (queuedError) throw queuedError

      const resultados = []
      for (const queued of queuedMessages || []) {
        const before = trim(queued.status_processamento)
        try {
          const result = await processQueuedReturn(queued, runtime)
          resultados.push({ mensagem_id: queued.id, status_anterior: before, status: result.status, erro: result.erro || null })
        } catch (error) {
          resultados.push({
            mensagem_id: queued.id,
            status_anterior: before,
            status: 'erro',
            erro: error instanceof Error ? error.message : 'Falha ao reprocessar mensagem TISS.',
          })
        }
      }

      return json({
        success: true,
        data: {
          modo: 'reprocessamento',
          solicitadas: requestedMessageIds.length,
          encontradas: (queuedMessages || []).length,
          resultados,
        },
      })
    }
    const scopedForce = body?.force === true && requestedConvenios.length > 0
    const protocolStatusDiagnostic = scopedForce && body?.diagnostico_status_protocolo === true
    const demonstrativeStatusEndpointDiagnostic = scopedForce && body?.diagnostico_demonstrativo_no_status === true
    const allowedScopedTypes = new Set(['ANALISE_CONTA', 'PAGAMENTO', 'PAGAMENTO_ODONTOLOGICO', 'RETORNO_RECURSO_GLOSA'])
    const requestedTypes = [...new Set(asArray(body?.tipos_demonstrativos).map((value) => trim(value).toUpperCase()).filter((value) => allowedScopedTypes.has(value)))]
    const requestedPaymentType = trim(body?.tipo_demonstrativo_pagamento_auto)
    if (scopedForce && requestedPaymentType && !['1', '3'].includes(requestedPaymentType)) throw new HttpError(400, 'Tipo de demonstrativo de pagamento do teste escopado deve ser 1 ou 3.')

    // Clinical monitoring is only invoked by the regular unscoped scheduled cycle.
    let clinicalMonitoring:any=null
    if(!requestedConvenios.length&&!requestedUnidades.length&&!requestedProtocols.length&&body?.force!==true&&!requestedMessageIds.length&&!requestedTypes.length&&!requestedPaymentConciliations.length&&!requestedPaymentCompetencies.length&&!requestedPaymentDates.length&&!requestedContractProviderCode&&!requestedPaymentType&&body?.diagnostico_status_protocolo!==true&&body?.diagnostico_demonstrativo_no_status!==true){
      try{clinicalMonitoring=await monitorClinicalAuthorizations(admin)}
      catch{clinicalMonitoring={status:'indisponivel'};console.warn('Monitoramento clínico indisponível; sincronização financeira preservada.')}
    }
    let rawConfigQuery = admin.from('convenios_integracao').select('*')
    if (requestedConvenios.length) rawConfigQuery = rawConfigQuery.in('convenio_id', requestedConvenios)
    const { data: rawConfigs, error: configError } = await rawConfigQuery.limit(100)
    if (configError) throw configError

    const convenioIds = [...new Set((rawConfigs || []).map((item) => trim(item.convenio_id)).filter(Boolean))]
    if (!convenioIds.length) return json({ success: true, data: { modo: requestedConvenios.length ? 'escopado' : 'agendado', elegiveis: 0, processados: 0, resultados: [], monitoramento_clinico:clinicalMonitoring } })
    const { data: convenios, error: convenioError } = await admin.from('convenios')
      .select('id, tenant_id, nome, registro_ans, codigo_ans')
      .in('id', convenioIds)
    if (convenioError) throw convenioError

    const candidates: Array<{ convenio: any; unidadeId: string; config: any }> = []
    for (const convenio of convenios || []) {
      let units = await unitsForConvenio(admin, convenio)
      if (requestedUnidades.length) units = units.filter((id) => requestedUnidades.includes(id))
      for (const unidadeId of units) {
        const effective = await loadEffectiveIntegrationConfig({ admin, tenantId: convenio.tenant_id, convenioId: convenio.id, unidadeId })
        const config = scopedForce
          ? {
              ...effective,
              ...(requestedTypes.length ? { tipos_demonstrativos: requestedTypes } : {}),
              ...(requestedPaymentType ? { tipo_demonstrativo_pagamento_auto: requestedPaymentType } : {}),
              ...(requestedProtocols.length ? { _requested_protocols: requestedProtocols } : {}),
              ...(requestedContractProviderCode ? { codigo_prestador_corpo: requestedContractProviderCode } : {}),
              ...(requestedPaymentConciliations.length ? { _requested_payment_conciliation_ids: requestedPaymentConciliations } : {}),
              ...(requestedPaymentCompetencies.length ? { _requested_payment_competencies: requestedPaymentCompetencies } : {}),
              ...(requestedPaymentDates.length ? { _requested_payment_dates: requestedPaymentDates } : {}),
            }
          : { ...effective, _storage_observation_dedupe: body?.source === 'pg_cron' && body?.force !== true &&
              !requestedConvenios.length && !requestedUnidades.length && !requestedProtocols.length &&
              !requestedMessageIds.length && !requestedTypes.length && !requestedPaymentConciliations.length &&
              !requestedPaymentCompetencies.length && !requestedPaymentDates.length && !requestedContractProviderCode &&
              !requestedPaymentType && !protocolStatusDiagnostic && !demonstrativeStatusEndpointDiagnostic }
        if (!scopedForce && !shouldRun(config)) continue
        candidates.push({ convenio, unidadeId, config })
      }
    }

    const results: any[] = []
    for (const candidate of candidates.slice(0, 100)) {
      try {
        if (demonstrativeStatusEndpointDiagnostic) {
          results.push({
            convenio_id: candidate.convenio.id,
            unidade_id: candidate.unidadeId,
            nome: candidate.convenio.nome,
            status: 'diagnostico',
            detalhes: await diagnoseDemonstrativeOnStatusEndpoint(admin, candidate.config, candidate.convenio, candidate.unidadeId),
          })
        } else if (protocolStatusDiagnostic) {
          results.push({
            convenio_id: candidate.convenio.id,
            unidade_id: candidate.unidadeId,
            nome: candidate.convenio.nome,
            status: 'diagnostico',
            detalhes: await diagnoseStatusProtocols(admin, candidate.config, candidate.convenio, candidate.unidadeId),
          })
        } else {
          results.push(await runConfig(admin, candidate.config, candidate.convenio, candidate.unidadeId, runtime))
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Falha desconhecida na sincronização.'
        try {
          await persistSyncState(admin, candidate.config, {
            ultima_sincronizacao_em: nowIso(),
            ultima_sincronizacao_status: 'erro',
            ultima_sincronizacao_detalhes: { erro: message.slice(0, 1500), unidade_id: candidate.unidadeId },
            updated_at: nowIso(),
          })
        } catch (persistError) {
          console.warn('Falha ao persistir erro da sincronização TISS:', persistError)
        }
        results.push({ convenio_id: candidate.convenio.id, unidade_id: candidate.unidadeId, status: 'erro', erro: message })
      }
    }

    return json({ success: true, data: {
      modo: requestedConvenios.length ? 'escopado' : 'agendado',
      forcar: scopedForce,
      tipos_solicitados: scopedForce ? requestedTypes : [],
      tipo_pagamento_solicitado: scopedForce ? (requestedPaymentType || null) : null,
      unidades_solicitadas: requestedUnidades,
      protocolos_solicitados: scopedForce ? requestedProtocols : [],
      codigo_prestador_corpo_teste: scopedForce ? (requestedContractProviderCode || null) : null,
      conciliacoes_pagamento_solicitadas: scopedForce ? requestedPaymentConciliations : [],
      competencias_pagamento_solicitadas: scopedForce ? requestedPaymentCompetencies : [],
      datas_pagamento_solicitadas: scopedForce ? requestedPaymentDates : [],
      diagnostico_status_protocolo: protocolStatusDiagnostic,
      diagnostico_demonstrativo_no_status: demonstrativeStatusEndpointDiagnostic,
      monitoramento_clinico: clinicalMonitoring,
      elegiveis: candidates.length,
      processados: results.length,
      resultados: results,
    } })
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500
    return json({ success: false, error: error instanceof Error ? error.message : 'Erro interno.' }, status)
  }
})
