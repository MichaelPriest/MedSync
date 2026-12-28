import { readTissXml, type XmlRef } from '../_shared/tissPackedXml.ts'
import { verifyPaymentReissues } from '../_shared/tissPaymentReissue.ts'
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
import { normalizeTissReturnXml, TISS_RETURN_TYPES } from '../_shared/tiss-return.ts'
import { isTissAnalysisFinalized, normalizeTissProtocolStatus } from '../_shared/tissDomains.ts'
import { validateTissPayload } from '../_shared/tissSchemaValidation.ts'
import { validateIncomingTissReturn } from '../_shared/tissIncomingValidation.mjs'
import { resolveTissGlosaMotivo } from '../_shared/tissGlosaMotivo.mjs'
import {
  guideIdForGlosa,
  guideLookupKeys,
  materializeAnalysisGuides,
  semanticAnalysisKey,
} from '../_shared/tissAnalysisApplication.ts'
import { applyResourceReturnGroups } from '../_shared/tissResourceApplication.ts'
import { allocatePaymentFinance, consolidatePaymentTaxes, paymentFinanceFromDetails, consolidateProductionEvidence, TAX_FIELDS } from '../_shared/tissPaymentFinance.mjs'

const ADMIN_ROLES = ['admin_grupo']
const STORAGE_BUCKET = 'anexos'
const PROCESSOR_VERSION = '2026-12-28.1'
const nowIso = () => new Date().toISOString()
const asNumber = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0
const asObject = (value: unknown): Record<string, any> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
const asArray = (value: unknown): any[] => Array.isArray(value) ? value : []

const normalizeIdentifier = (value: unknown) => {
  const text = String(value ?? '').trim().toUpperCase()
  if (!text) return ''
  if (/^\d+$/.test(text)) return text.replace(/^0+(?=\d)/, '')
  return text.replace(/\s+/g, ' ')
}

const LOT_TYPE_ALIASES = [
  { type: 'PS', aliases: ['PRONTOSOCORRO', 'PS'] },
  { type: 'INT', aliases: ['INTERNACAO', 'INT'] },
  { type: 'AMB', aliases: ['AMBULATORIAL', 'AMB'] },
  { type: 'EXA', aliases: ['EXAMES', 'EXAME', 'EXA'] },
]

const compactLot = (value: unknown) => String(value ?? '').trim()
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '')
const normalizeLotReference = (value: unknown) => {
  const source = compactLot(value)
  return /^\d+$/.test(source) ? source.replace(/^0+(?=\d)/, '') : source
}
const parseLotIdentity = (value: unknown) => {
  const source = compactLot(value)
  if (!source) return { type: '', reference: '', canonical: '' }
  for (const entry of LOT_TYPE_ALIASES) {
    for (const alias of [...entry.aliases].sort((a, b) => b.length - a.length)) {
      if (!source.startsWith(alias) || source.length === alias.length) continue
      const reference = normalizeLotReference(source.slice(alias.length))
      if (reference) return { type: entry.type, reference, canonical: `${entry.type}:${reference}` }
    }
  }
  const reference = normalizeLotReference(source)
  return { type: '', reference, canonical: reference ? `REF:${reference}` : '' }
}
const validDate = (value: unknown) => {
  const text = String(value ?? '').trim()
  if (!text) return null
  const candidate = /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : text.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? candidate : null
}

const appendUnique = (current: any[], incoming: any[], keyOf: (item: any) => string) => {
  const map = new Map<string, any>()
  for (const item of [...current, ...incoming]) {
    const key = keyOf(item)
    if (key) map.set(key, item)
  }
  return [...map.values()]
}

const semanticPaymentKey = (item: Record<string, any>) => [
  normalizeIdentifier(item.numero_protocolo),
  parseLotIdentity(item.numero_lote).canonical,
  String(item.data_pagamento || ''),
  String(item.tipo_pagamento_tiss || ''),
  asNumber(item.valor_liberado ?? item.valor_pago).toFixed(2),
].join('|')

const samePaymentMovement = (a: any, b: any) => {
  if (semanticPaymentKey(asObject(a)) !== semanticPaymentKey(asObject(b))) return false
  const guidesA = [...new Set(asArray(a.guias_movimento).map(String))].sort()
  const guidesB = [...new Set(asArray(b.guias_movimento).map(String))].sort()
  if (guidesA.length && guidesB.length) return guidesA.join('|') === guidesB.join('|')
  if (a.numero_demonstrativo && b.numero_demonstrativo) return String(a.numero_demonstrativo) === String(b.numero_demonstrativo)
  if (a.tiss_mensagem_id && b.tiss_mensagem_id) return a.tiss_mensagem_id === b.tiss_mensagem_id
  // Compatibilidade apenas para histórico sem identificação documental.
  return true
}
const mergePaymentHistory = (items: any[], additions: any[]) => {
  const result: any[] = []
  for (const item of [...items, ...additions]) {
    const index = result.findIndex(current => samePaymentMovement(current, item))
    if (index === -1) result.push(item)
    else result[index] = { ...result[index], ...item }
  }
  return result
}

const protocolsFromConciliation = (row: Record<string, any>) => {
  const metadata = asObject(row.metadata)
  const metadataProtocols = asArray(metadata.protocolos).map((item) => typeof item === 'object' ? item?.numero : item)
  return [row.protocolo, metadata.protocolo, metadata.numero_protocolo, asObject(metadata.xml_processado).numero_protocolo, ...metadataProtocols]
    .map(normalizeIdentifier).filter(Boolean)
}
const lotIdentitiesFromConciliation = (row: Record<string, any>) => {
  const metadata = asObject(row.metadata)
  return [row.numero_lote, metadata.numero_lote, metadata.lote, metadata.pre_nota, metadata.preNota, asObject(metadata.xml_processado).numero_lote]
    .map(parseLotIdentity).filter((item) => item.reference)
}
const lotMatchesConciliation = (row: Record<string, any>, lot: unknown) => {
  const incoming = parseLotIdentity(lot)
  if (!incoming.reference) return false
  return lotIdentitiesFromConciliation(row).some((candidate) => candidate.reference === incoming.reference && (!incoming.type || candidate.type === incoming.type))
}

async function loadConciliationCandidates(admin: any, tenantId: string, convenioId: string) {
  const rows: Record<string, any>[] = []
  const pageSize = 500
  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await admin.from('conciliacoes')
      .select('id, tenant_id, unidade_id, convenio_id, numero_lote, protocolo, codigo_prestador_operadora, data_pagamento, valor_cobrado, valor_pago, valor_glosa, valor_recurso, valor_recurso_deferido, valor_recurso_indeferido, valor_recurso_em_aberto, valor_glosa_original, valor_pago_sem_recurso, valor_tributos, valor_irrf, valor_iss, valor_inss, valor_pis, valor_cofins, valor_csll, status, metadata, historico_pagamentos, updated_at')
      .eq('tenant_id', tenantId).eq('convenio_id', convenioId)
      .order('id', { ascending: true }).range(offset, offset + pageSize - 1)
    if (error) throw error
    rows.push(...(data || []))
    if (!data || data.length < pageSize) break
  }
  return rows
}

function resolveConciliation({ candidates, explicitId, protocol, lot }: { candidates: Record<string, any>[]; explicitId?: string | null; protocol?: unknown; lot?: unknown }) {
  const normalizedProtocol = normalizeIdentifier(protocol)
  const incomingLot = parseLotIdentity(lot)
  if (explicitId) {
    const row = candidates.find((item) => String(item.id) === String(explicitId))
    if (row) {
      if (normalizedProtocol && !protocolsFromConciliation(row).includes(normalizedProtocol)) throw new Error('Conciliação vinculada não corresponde ao protocolo informado no retorno TISS.')
      if (incomingLot.reference && !lotMatchesConciliation(row, lot)) throw new Error('Conciliação vinculada não corresponde ao lote/pré-nota informado no retorno TISS.')
      return { row, criterion: 'conciliacao_id' }
    }
  }
  let matches = candidates
  const criteria: string[] = []
  if (normalizedProtocol) {
    matches = matches.filter((row) => protocolsFromConciliation(row).includes(normalizedProtocol))
    criteria.push('protocolo')
  }
  if (incomingLot.reference) {
    matches = matches.filter((row) => lotMatchesConciliation(row, lot))
    criteria.push('lote')
  }
  if (matches.length === 1 && criteria.length) return { row: matches[0], criterion: criteria.join('+') }
  if (matches.length > 1 && criteria.length) throw new Error(`Retorno TISS ambíguo: ${matches.length} conciliações atendem ao critério ${criteria.join('+')}.`)
  throw new Error('Não foi possível localizar uma conciliação única para o retorno TISS.')
}

async function ensureImportedDemonstrative({ admin, queue, conciliation, normalized }: any) {
  const number = String(normalized.numero_demonstrativo || `TISS-${String(queue.hash_sha256).slice(0, 16)}`)
  const payload = asObject(normalized.payload)
  const totals = asObject(payload.totais)
  const isAnalysis = normalized.tipo_mensagem === TISS_RETURN_TYPES.ANALISE_CONTA
  const analysisPending = isAnalysis && (
    !isTissAnalysisFinalized(payload.situacao_protocolo) ||
    asArray(payload.guias).some((guide) => !isTissAnalysisFinalized(asObject(guide).situacao_guia))
  )
  const glosaDivergente = isAnalysis && Boolean(payload.glosa_divergente)
  const glosaBlocked = analysisPending || glosaDivergente
  const auditTotals = isAnalysis ? {
    ...totals,
    valor_glosa: glosaBlocked ? 0 : asNumber(totals.valor_glosa),
    valor_glosa_informado_operadora: asNumber(totals.valor_glosa),
    valor_glosa_aplicavel: glosaBlocked ? 0 : asNumber(totals.valor_glosa),
  } : totals
  const { data: existing, error: existingError } = await admin.from('demonstrativos_importados')
    .select('id, metadata').eq('tenant_id', queue.tenant_id).eq('conciliacao_id', conciliation.id).eq('numero_demonstrativo', number).limit(20)
  if (existingError) throw existingError
  const byMessage = (existing || []).find((row: any) => asObject(row.metadata).tiss_mensagem_id === queue.id)
  if (byMessage) {
    const previousMetadata = asObject(byMessage.metadata)
    const { error } = await admin.from('demonstrativos_importados').update({
      metadata: {
        ...previousMetadata,
        totais: auditTotals,
        ...(Array.isArray(payload.debitos_creditos) ? { debitos_creditos: payload.debitos_creditos } : {}),
        ...(isAnalysis ? {
          totais_informados_operadora: totals,
          analise_pendente: analysisPending,
          glosa_divergente: glosaDivergente,
          glosa_requer_revisao: glosaBlocked,
        } : {}),
      },
      updated_at: nowIso(),
    }).eq('id', byMessage.id).eq('tenant_id', queue.tenant_id)
    if (error) throw error
    return { id: byMessage.id, duplicate: true }
  }
  const { data, error } = await admin.from('demonstrativos_importados').insert({
    tenant_id: queue.tenant_id,
    conciliacao_id: conciliation.id,
    numero_demonstrativo: number,
    data_emissao: validDate(payload.data_emissao),
    data_pagamento: validDate(payload.data_pagamento),
    total_lotes: [TISS_RETURN_TYPES.PAGAMENTO, TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO].includes(normalized.tipo_mensagem) ? Math.max(1, asArray(payload.movimentos).length) : 1,
    total_guias: asArray(payload.guias).length,
    valor_total: asNumber(totals.valor_liberado || totals.valor_recebido || totals.valor_informado),
    xml_original: null,
    metadata: {
      origem: 'webservice_tiss', tiss_mensagem_id: queue.id, tiss_hash_sha256: queue.hash_sha256,
      tiss_storage_path: queue.storage_path, versao_tiss: normalized.versao_tiss,
      tipo_mensagem: normalized.tipo_mensagem, tipo_demonstrativo_ans: payload.tipo_demonstrativo_ans || null,
      numero_protocolo: normalized.numero_protocolo || null, numero_lote: payload.numero_lote || null,
      totais: auditTotals,
      ...(Array.isArray(payload.debitos_creditos) ? { debitos_creditos: payload.debitos_creditos } : {}),
      ...(isAnalysis ? {
        totais_informados_operadora: totals,
        analise_pendente: analysisPending,
        glosa_divergente: glosaDivergente,
        glosa_requer_revisao: glosaBlocked,
      } : {}),
      xml_preservado_storage_privado: true,
    },
  }).select('id').single()
  if (error) throw error
  return { id: data.id, duplicate: false }
}

const semanticGlosaKey = (item: Record<string, any>, protocol: unknown) => [
  normalizeIdentifier(protocol), normalizeIdentifier(item.numero_guia_prestador), normalizeIdentifier(item.numero_guia_operadora),
  String(item.sequencial_item || ''), String(item.codigo_glosa || ''), String(item.codigo_procedimento || ''), asNumber(item.valor_glosa).toFixed(2),
].join('|')

async function applyAnalysisReturn(admin: any, queue: any, normalized: any, options: { createDemonstrative?: boolean } = {}) {
  const candidates = await loadConciliationCandidates(admin, queue.tenant_id, queue.convenio_id)
  const payload = asObject(normalized.payload)
  const totals = asObject(payload.totais)
  const resolved = resolveConciliation({ candidates, explicitId: queue.conciliacao_id, protocol: normalized.numero_protocolo || payload.numero_protocolo, lot: payload.numero_lote })
  const conciliation = resolved.row
  const metadata = asObject(conciliation.metadata)
  const reportedGlosa = Math.max(0, asNumber(totals.valor_glosa))
  const protocolStatus = String(payload.situacao_protocolo || '').trim()
  const guides = asArray(payload.guias)
  const analysisPending = !isTissAnalysisFinalized(protocolStatus) || guides.some((guide) => !isTissAnalysisFinalized(asObject(guide).situacao_guia))
  const glosaDivergente = Boolean(payload.glosa_divergente)
  const glosaBlocked = analysisPending || glosaDivergente
  const totalGlosa = glosaBlocked ? 0 : reportedGlosa
  const detailedGlosas = asArray(payload.glosas).filter((item) => asNumber(item?.valor_glosa) > 0)
  const glosaSemDetalhamento = !glosaBlocked && totalGlosa > 0 && detailedGlosas.length === 0
  const analysisEntry: Record<string, any> = {
    origem: 'webservice_tiss', tiss_mensagem_id: queue.id, numero_demonstrativo: normalized.numero_demonstrativo || null,
    numero_protocolo: normalized.numero_protocolo || null, numero_lote: payload.numero_lote || conciliation.numero_lote || null,
    versao_tiss: normalized.versao_tiss, data_emissao: payload.data_emissao || null,
    situacao_protocolo: protocolStatus || null,
    valor_informado: asNumber(totals.valor_informado), valor_processado: asNumber(totals.valor_processado),
    valor_liberado: asNumber(totals.valor_liberado), valor_glosa: totalGlosa,
    valor_glosa_informado_operadora: reportedGlosa, valor_glosa_aplicavel: totalGlosa,
    analise_pendente: analysisPending, glosa_divergente: glosaDivergente,
    glosa_sem_detalhamento: glosaSemDetalhamento,
    quantidade_guias: guides.length, storage_path: queue.storage_path,
  }
  analysisEntry.chave_movimento = semanticAnalysisKey(analysisEntry)
  const analysisHistory = appendUnique(asArray(metadata.demonstrativos_analise_tiss), [analysisEntry], (item) => semanticAnalysisKey(item))
  const currentPaid = Math.max(0, asNumber(conciliation.valor_pago))
  const hasPayment = currentPaid > 0
  const currentStatus = String(conciliation.status || '')
  const nextStatus = glosaBlocked
    ? currentStatus
    : totalGlosa > 0
      ? (hasPayment ? 'conciliada_com_glosa' : 'com_glosa')
      : (hasPayment ? 'conciliada' : (['com_glosa', 'conciliada_com_glosa'].includes(currentStatus) ? 'pendente' : currentStatus))

  const { error: updateError } = await admin.from('conciliacoes').update({
    valor_cobrado: asNumber(conciliation.valor_cobrado) > 0 ? conciliation.valor_cobrado : asNumber(totals.valor_informado),
    // Demonstrativo de análise e status de protocolo nunca comprovam pagamento.
    valor_pago: currentPaid,
    valor_pago_sem_recurso: asNumber(conciliation.valor_pago_sem_recurso),
    valor_glosa: glosaBlocked ? asNumber(conciliation.valor_glosa) : totalGlosa,
    valor_glosa_original: glosaBlocked
      ? asNumber(conciliation.valor_glosa_original)
      : Math.max(asNumber(conciliation.valor_glosa_original), asNumber(conciliation.valor_glosa), totalGlosa),
    historico_pagamentos: asArray(conciliation.historico_pagamentos),
    status: nextStatus,
    metadata: {
      ...metadata,
      demonstrativos_analise_tiss: analysisHistory,
      ultimo_demonstrativo_analise_tiss: analysisEntry,
      resumo_analise_tiss: {
        valor_informado: analysisEntry.valor_informado,
        valor_processado: analysisEntry.valor_processado,
        valor_liberado: analysisEntry.valor_liberado,
        valor_glosa: analysisEntry.valor_glosa,
        valor_glosa_informado_operadora: analysisEntry.valor_glosa_informado_operadora,
        valor_glosa_aplicavel: analysisEntry.valor_glosa_aplicavel,
        analise_pendente: analysisEntry.analise_pendente,
        glosa_divergente: analysisEntry.glosa_divergente,
        glosa_sem_detalhamento: analysisEntry.glosa_sem_detalhamento,
        quantidade_guias: analysisEntry.quantidade_guias,
      },
      ...(analysisPending ? {
        retorno_tiss_pendente: {
          situacao_protocolo: protocolStatus || null,
          situacao_protocolo_label: normalizeTissProtocolStatus(protocolStatus).label,
          guias_aguardando_conclusao: guides.filter((guide) => !isTissAnalysisFinalized(asObject(guide).situacao_guia)).length,
          valor_glosa_informado_operadora: reportedGlosa,
          valor_glosa_aplicavel: 0,
          aguardando_conclusao_analise: true,
        },
      } : { retorno_tiss_pendente: null }),
      ...(glosaSemDetalhamento || glosaDivergente ? {
        glosa_tiss_requer_revisao: {
          valor_informado_operadora: reportedGlosa,
          valor_aplicavel: 0,
          motivo: glosaDivergente
            ? 'Os totais de glosa do protocolo, guias e itens não conferem entre si.'
            : 'O demonstrativo informa valor de glosa, mas não contém motivo/código ou detalhamento suficiente para criar itens de recurso.',
          aguardando_revisao: true,
        },
      } : {}),
      ultimo_retorno_tiss_em: nowIso(),
    },
    updated_at: nowIso(),
  }).eq('id', conciliation.id).eq('tenant_id', queue.tenant_id)
  if (updateError) throw updateError

  const guideResult = await materializeAnalysisGuides({ admin, queue, conciliation, normalized })
  const { data: existingGlosas, error: glosaLoadError } = await admin.from('glosas')
    .select('id, codigo_glosa, valor, metadata').eq('tenant_id', queue.tenant_id).eq('conciliacao_id', conciliation.id).limit(5000)
  if (glosaLoadError) throw glosaLoadError
  const existingKeys = new Set((existingGlosas || []).map((row: any) => {
    const m = asObject(row.metadata)
    return m.tiss_semantic_key || semanticGlosaKey({ ...m, codigo_glosa: row.codigo_glosa, valor_glosa: row.valor }, m.numero_protocolo || normalized.numero_protocolo)
  }).filter(Boolean))

  // Nunca inventa uma glosa genérica pelo saldo entre informado e liberado.
  // Só materializa itens que tenham valor e origem/código identificável no XML.
  const glosaItems = glosaBlocked ? [] : detailedGlosas
  // A descrição do procedimento e o motivo de glosa pertencem a domínios diferentes.
  // Consulta o catálogo ANS somente para os códigos dos itens que podem ser materializados.
  const codigosGlosa = [...new Set(glosaItems.map(item => String(item?.codigo_glosa || '').trim()).filter(Boolean))]
  const descricaoPorCodigo = new Map<string, string>()
  for (let i = 0; i < codigosGlosa.length; i += 100) {
    const { data, error } = await admin.from('glosas_ans').select('codigo,descricao').in('codigo', codigosGlosa.slice(i, i + 100))
    if (error) {
      console.warn('Catálogo de motivos de glosa ANS indisponível; usando descrição explícita ou código TISS.')
      continue
    }
    for (const row of data || []) {
      const descricao = String(row.descricao || '').trim()
      if (descricao) descricaoPorCodigo.set(String(row.codigo || '').trim(), descricao)
    }
  }
  const inserts: any[] = []
  for (const raw of glosaItems) {
    const item = asObject(raw)
    const key = semanticGlosaKey(item, normalized.numero_protocolo)
    if (!key || existingKeys.has(key)) continue
    existingKeys.add(key)
    const codigoGlosa = String(item.codigo_glosa || '').trim()
    const { motivo: motivoGlosa, descricaoCatalogo, descricaoProcedimento } = resolveTissGlosaMotivo(item, descricaoPorCodigo.get(codigoGlosa))
    inserts.push({
      tenant_id: queue.tenant_id, conciliacao_id: conciliation.id, unidade_id: conciliation.unidade_id,
      convenio_id: queue.convenio_id, guia_tiss_id: guideIdForGlosa(guideResult.idsByKey, item),
      codigo_glosa: item.codigo_glosa || null,
      descricao: motivoGlosa,
      motivo: motivoGlosa,
      valor: Math.max(0, asNumber(item.valor_glosa)), status: 'pendente',
      data_identificacao: validDate(payload.data_emissao) || new Date().toISOString().slice(0, 10),
      metadata: {
        origem: 'webservice_tiss', tiss_mensagem_id: queue.id, tiss_semantic_key: key,
        numero_demonstrativo: normalized.numero_demonstrativo || null, numero_protocolo: normalized.numero_protocolo || null,
        versao_tiss: normalized.versao_tiss, sequencial_item: item.sequencial_item || null,
        numero_guia_prestador: item.numero_guia_prestador || null, numero_guia_operadora: item.numero_guia_operadora || null,
        codigo_tabela: item.codigo_tabela || null, codigo_procedimento: item.codigo_procedimento || null,
        data_realizacao: validDate(item.data_realizacao) || null,
        quantidade_executada: item.quantidade_executada ?? null,
        valores_demonstrativo_confirmados: item.valores_demonstrativo_confirmados === true,
        codigo_glosa: item.codigo_glosa || null, descricao_glosa: item.descricao_glosa || null,
        descricao_glosa_catalogo: descricaoCatalogo || null, descricao_procedimento: descricaoProcedimento || null,
        valor_informado: asNumber(item.valor_informado), valor_processado: asNumber(item.valor_processado),
        valor_liberado: asNumber(item.valor_liberado), sem_detalhamento: false,
      },
    })
  }
  if (inserts.length) {
    const { error } = await admin.from('glosas').insert(inserts)
    if (error) {
      const detail = [error?.message, error?.details, error?.hint, error?.code].filter(Boolean).join(' | ')
      throw new Error(`Falha ao inserir glosas TISS: ${detail || 'erro sem detalhe'}`)
    }
  }

  const demonstrative = options.createDemonstrative === false
    ? null
    : await ensureImportedDemonstrative({ admin, queue, conciliation, normalized })
  return {
    tipo: 'analise_conta', fonte: 'webservice_tiss',
    conciliacoes: [conciliation.id], criterio_vinculo: resolved.criterion,
    demonstrativo_importado_id: demonstrative?.id || null, guias_encontradas: guideResult.total,
    guias_inseridas: guideResult.inserted, guias_atualizadas: guideResult.updated,
    glosas_inseridas: inserts.length, valor_glosa: totalGlosa, valor_glosa_informado: reportedGlosa,
    glosa_sem_detalhamento: glosaSemDetalhamento,
    analise_pendente: analysisPending, glosa_divergente: glosaDivergente,
    valor_liberado: asNumber(totals.valor_liberado),
    valor_pago_alterado: false,
  }
}

async function applyPaymentGuides(
  admin: any,
  queue: any,
  conciliation: any,
  payload: any,
  paymentDate: string | null,
  replaceProvisional = false,
) {
  const guides = asArray(payload.guias).filter((guide) => guideLookupKeys(asObject(guide)).length)
  if (!guides.length) return { atualizadas: 0, recebidas: asArray(payload.guias).length, nao_vinculadas: asArray(payload.guias).length }
  const { data: rows, error } = await admin.from('guias_tiss')
    .select('id, numero_guia_prestador, numero_guia_operadora, valor_informado_guia, valor_pago_guia, valor_recurso_deferido, valor_recurso_indeferido, valor_recurso_em_aberto, historico_pagamentos, metadata')
    .eq('tenant_id', queue.tenant_id).eq('conciliacao_id', conciliation.id).limit(5000)
  if (error) throw error
  const byKey = new Map<string, any[]>()
  for (const row of rows || []) for (const key of guideLookupKeys(row)) byKey.set(key, [...(byKey.get(key) || []), row])
  let updated = 0
  for (const raw of guides) {
    const guide = asObject(raw)
    const matches = [...new Set(guideLookupKeys(guide).flatMap(key => (byKey.get(key) || []).map(row => row.id)).filter(Boolean))]
    if (matches.length !== 1) continue
    const row = (rows || []).find((item: any) => item.id === matches[0])
    const rowMetadata = asObject(row?.metadata)
    const guidePaymentDate = validDate(guide.data_pagamento) || paymentDate
    const provisionalGuide = Boolean(rowMetadata.pagamento_confirmado_usuario_provisorio)
    const incomingPaid = Math.max(0, asNumber(guide.valor_liberado))
    const incomingGlosa = Math.max(0, asNumber(guide.valor_glosa))
    const completeProductionGuide = String(guide.tipo_pagamento_tiss || '') === '1'
      && asNumber(row.valor_informado_guia) > 0
      && Math.round((incomingPaid + incomingGlosa) * 100) === Math.round(asNumber(row.valor_informado_guia) * 100)
      && ![row.valor_recurso_deferido, row.valor_recurso_indeferido, row.valor_recurso_em_aberto].some(value => asNumber(value) > 0)
      && !asArray(row.historico_pagamentos).some(old => validDate(old.data_pagamento) && validDate(old.data_pagamento) !== guidePaymentDate)
    const paid = (replaceProvisional || provisionalGuide || completeProductionGuide)
      ? incomingPaid
      : Math.max(asNumber(row?.valor_pago_guia), incomingPaid)
    const guideTaxes = Object.fromEntries(TAX_FIELDS.filter(field => guide[field] !== undefined && guide[field] !== null).map(field => [field, guide[field]]))
    const proof = {
      origem: 'webservice_tiss', tiss_mensagem_id: queue.id, numero_demonstrativo: guide.numero_demonstrativo || null,
      numero_protocolo: guide.numero_protocolo || null, data_pagamento: guidePaymentDate,
      tipo_pagamento_tiss: '1', valor_pago: paid, valor_liberado: paid, valor_glosa: incomingGlosa, ...guideTaxes,
    }
    const previousGuideHistory = asArray(row.historico_pagamentos).filter(old => old.numero_demonstrativo !== proof.numero_demonstrativo || old.valor_pago !== proof.valor_pago)
    const { error: updateError } = await admin.from('guias_tiss').update({
      valor_pago_guia: paid,
      ...(completeProductionGuide ? {
        valor_pago_sem_recurso: paid, valor_glosa_guia: incomingGlosa, valor_glosa_original: incomingGlosa,
        ...guideTaxes, ...(guide.valor_liquido !== undefined ? { valor_liquido_pagamento: guide.valor_liquido } : {}),
        historico_pagamentos: [proof],
      } : {}),
      // The guide's forecast is independent of the date on the payment XML.
      data_pagamento_realizada: guidePaymentDate || undefined,
      metadata: {
        ...rowMetadata,
        ...(completeProductionGuide && previousGuideHistory.length ? { historico_pagamentos_substituidos_tiss: [...asArray(rowMetadata.historico_pagamentos_substituidos_tiss), ...previousGuideHistory] } : {}),
        ultimo_pagamento_tiss_mensagem_id: queue.id,
        pagamento_tiss_atualizado_em: nowIso(),
        ...((replaceProvisional || provisionalGuide) ? {
          pagamento_confirmado_usuario_provisorio: false,
          pagamento_provisorio_substituido_em: nowIso(),
        } : {}),
      },
      updated_at: nowIso(),
    }).eq('id', matches[0]).eq('tenant_id', queue.tenant_id)
    if (updateError) throw updateError
    updated += 1
  }
  return { atualizadas: updated, recebidas: asArray(payload.guias).length, nao_vinculadas: Math.max(0, asArray(payload.guias).length - updated) }
}

const paymentGroupPayload = (payload: Record<string, any>, movements: any[], paymentDate: string | null) => {
  const guias = movements.flatMap((movement) => {
    const items = asArray(movement?.guias).map(guide => ({ ...guide,
      data_pagamento: guide.data_pagamento || movement.data_pagamento || paymentDate,
      numero_protocolo: guide.numero_protocolo || movement.numero_protocolo,
      numero_demonstrativo: movement.numero_demonstrativo || payload.numero_demonstrativo,
      tipo_pagamento_tiss: guide.tipo_pagamento_tiss || movement.tipo_pagamento_tiss,
    }))
    const sum = items.reduce((s,g) => s + Math.round(asNumber(g.valor_liberado) * 100), 0)
    if (!items.length || sum !== Math.round(asNumber(movement.valor_liberado) * 100)) return items
    return allocatePaymentFinance(items, movement.debitos_creditos).movements
  })
  const totals = {
    valor_informado: movements.reduce((sum, item) => sum + Math.max(0, asNumber(item?.valor_informado)), 0),
    valor_processado: movements.reduce((sum, item) => sum + Math.max(0, asNumber(item?.valor_processado)), 0),
    valor_liberado: movements.reduce((sum, item) => sum + Math.max(0, asNumber(item?.valor_liberado)), 0),
    valor_glosa: movements.reduce((sum, item) => sum + Math.max(0, asNumber(item?.valor_glosa)), 0),
  }
  const details = movements.flatMap(m => asArray(m.debitos_creditos))
  const { debitos_creditos: _details, ...finance } = details.length ? paymentFinanceFromDetails(details, totals.valor_liberado) : { debitos_creditos: [] }
  return {
    ...payload,
    debitos_creditos: details,
    numero_protocolo: movements[0]?.numero_protocolo || payload.numero_protocolo || null,
    numero_lote: movements[0]?.numero_lote || payload.numero_lote || null,
    data_pagamento: paymentDate || movements[0]?.data_pagamento || payload.data_pagamento || null,
    tipo_pagamento_tiss: movements[0]?.tipo_pagamento_tiss || payload.tipo_pagamento_tiss || null,
    totais: { ...totals, ...finance },
    movimentos: movements,
    guias,
  }
}

function previousPaymentReader(admin: any, queue: any, type: string) {
  // Cache only for this import. A single XML may contain many lots.
  const cache = new Map<string, any[]>()
  return async (item: Record<string, any>) => {
    const key = JSON.stringify([item.tiss_mensagem_id, item.numero_demonstrativo, item.storage_path])
    const hit = cache.get(key)
    if (hit) return hit
    const { data, error } = await admin.from('tiss_mensagens_recebidas')
      .select('id,tenant_id,versao_tiss,storage_path,hash_sha256')
      .eq('tenant_id', queue.tenant_id).eq('id', item.tiss_mensagem_id)
      .eq('numero_demonstrativo', item.numero_demonstrativo).eq('tipo_mensagem', type)
      .eq('status_processamento', 'processado').maybeSingle()
    if (error || !data || data.tenant_id !== queue.tenant_id || (item.storage_path && item.storage_path !== data.storage_path)) {
      throw new Error('Demonstrativo anterior indisponível.')
    }
    const xml = await readPrivateXml(admin, data)
    const source = normalizeTissReturnXml(xml, { type, version: data.versao_tiss || undefined })
    if (String(source.numero_demonstrativo) !== String(item.numero_demonstrativo)) throw new Error('Demonstrativo divergente.')
    const movements = asArray(asObject(source.payload).movimentos)
    cache.set(key, movements)
    return movements
  }
}

async function applyPaymentReturn(admin: any, queue: any, normalized: any, allowedConciliationIds: string[] = []) {
  const allowedSet = new Set(allowedConciliationIds.map((value) => String(value || '').trim()).filter(Boolean))
  const allCandidates = await loadConciliationCandidates(admin, queue.tenant_id, queue.convenio_id)
  const candidates = allowedSet.size ? allCandidates.filter((item) => allowedSet.has(String(item.id))) : allCandidates
  const payload = asObject(normalized.payload)
  const isDental = normalized.tipo_mensagem === TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO
  const rawMovements = asArray(payload.movimentos)
  const baseMovements = rawMovements.length ? rawMovements : [{
    numero_protocolo: normalized.numero_protocolo || payload.numero_protocolo, numero_lote: payload.numero_lote,
    tipo_pagamento_tiss: payload.tipo_pagamento_tiss || (isDental ? '3' : ''), data_pagamento: payload.data_pagamento,
    valor_informado: asNumber(payload?.totais?.valor_informado), valor_processado: asNumber(payload?.totais?.valor_processado),
    valor_liberado: asNumber(payload?.totais?.valor_liberado || payload?.totais?.valor_recebido), valor_glosa: asNumber(payload?.totais?.valor_glosa),
    guias: asArray(payload.guias),
  }]
  const { movements, unallocated } = allocatePaymentFinance(baseMovements, payload.debitos_creditos)
  const groups = new Map<string, { conciliation: any; criterion: string; movements: any[] }>()
  const protocols: { external: string; id: string }[] = []
  let skippedOutsideScope = 0
  for (const movement of movements) {
    const movementProtocol = movement.numero_protocolo || normalized.numero_protocolo
    const normalizedProtocol = normalizeIdentifier(movementProtocol)
    const incomingLot = parseLotIdentity(movement.numero_lote)
    if (allowedSet.size && !candidates.some(row => incomingLot.reference ? lotMatchesConciliation(row, movement.numero_lote) : protocolsFromConciliation(row).includes(normalizedProtocol))) {
      skippedOutsideScope += 1
      continue
    }
    let resolved
    try {
      resolved = resolveConciliation({ candidates, explicitId: movements.length === 1 ? queue.conciliacao_id : null, protocol: movementProtocol, lot: movement.numero_lote })
    } catch (error) {
      // Protocolos de pagamento complementar podem divergir do protocolo original.
      // Exigir todas as guias do movimento em uma única conciliação do mesmo tenant.
      const guides = asArray(movement.guias)
      const numbers = [...new Set(guides.map(g => String(g.numero_guia_operadora || '').trim()).filter(Boolean))]
      if (!incomingLot.reference || !numbers.length || guides.some(g => !String(g.numero_guia_operadora || '').trim())) throw error
      const { data: guideRows, error: guideError } = await admin.from('guias_tiss')
        .select('conciliacao_id, numero_guia_operadora')
        .eq('tenant_id', queue.tenant_id).in('numero_guia_operadora', numbers)
      if (guideError) throw guideError
      const ids = [...new Set((guideRows || []).map((g: any) => String(g.conciliacao_id || '')).filter(Boolean))]
      const matchingIds = ids.filter(id => numbers.every(n => (guideRows || []).some((g: any) => String(g.conciliacao_id) === id && String(g.numero_guia_operadora) === n)))
      if (matchingIds.length !== 1 || ids.length !== 1) throw error
      const id = matchingIds[0]
      if ((allowedSet.size && !allowedSet.has(id)) || (movements.length === 1 && queue.conciliacao_id && String(queue.conciliacao_id) !== id)) throw error
      const { data: target, error: targetError } = await admin.from('conciliacoes').select('*')
        .eq('tenant_id', queue.tenant_id).eq('id', id).maybeSingle()
      if (targetError) throw targetError
      if (!target || !lotMatchesConciliation(target, movement.numero_lote)) throw error
      resolved = { row: target, criterion: 'lote+guias_operadora' }
    }
    // O protocolo de recurso recebido substitui o identificador interno somente
    // quando lote, conciliação e sufixo do protocolo identificam o mesmo recurso.
    if (String(movement.tipo_pagamento_tiss || payload.tipo_pagamento_tiss || '') === '2') {
      const external = String(movementProtocol || '').trim()
      if (/^\d{12}$/.test(external) && incomingLot.reference && lotMatchesConciliation(resolved.row, movement.numero_lote)) {
        protocols.push({ external, id: resolved.row.id })
      }
    }
    const current = groups.get(resolved.row.id) || { conciliation: resolved.row, criterion: resolved.criterion, movements: [] }
    current.movements.push(movement)
    groups.set(resolved.row.id, current)
  }

  // Resolve every ambiguous movement before changing any lot or resource.
  const loadPrevious = previousPaymentReader(admin, queue, normalized.tipo_mensagem)
  const prepared = []
  for (const group of groups.values()) {
    const conciliation = group.conciliation
    const metadata = asObject(conciliation.metadata)
    const incoming = group.movements.map((movement) => ({
      origem: 'webservice_tiss', tiss_mensagem_id: queue.id, numero_demonstrativo: movement.numero_demonstrativo || normalized.numero_demonstrativo || null,
      numero_protocolo: movement.numero_protocolo || normalized.numero_protocolo || null, numero_lote: movement.numero_lote || null,
      tipo_pagamento_tiss: String(movement.tipo_pagamento_tiss || payload.tipo_pagamento_tiss || (isDental ? '3' : '')),
      tipo_demonstrativo_ans: payload.tipo_demonstrativo_ans || (isDental ? '3' : '1'),
      data_pagamento: movement.data_pagamento || payload.data_pagamento || null,
      valor_informado: asNumber(movement.valor_informado), valor_processado: asNumber(movement.valor_processado),
      valor_liberado: asNumber(movement.valor_liberado), valor_pago: asNumber(movement.valor_liberado), valor_glosa: asNumber(movement.valor_glosa),
      versao_tiss: normalized.versao_tiss, storage_path: queue.storage_path,
      ...(Array.isArray(movement.debitos_creditos) ? paymentFinanceFromDetails(movement.debitos_creditos, movement.valor_liberado) : {}),
      ...(asArray(movement.guias).length ? {
        guias_movimento: [...new Set(asArray(movement.guias).map(g => String(g.numero_guia_operadora || g.numero_guia_prestador || '').trim()).filter(Boolean))].sort(),
        total_guias: asArray(movement.guias).length,
      } : {}),
    })).map((item) => ({ ...item, chave_movimento: semanticPaymentKey(item) }))

    const documents = asArray(metadata.demonstrativos_pagamento)
    const checked = await verifyPaymentReissues(
      [...documents, ...asArray(conciliation.historico_pagamentos)], incoming,
      group.movements, semanticPaymentKey, loadPrevious,
    )
    prepared.push({ group, incoming, previous: checked.previous, reissues: checked.reissues, boundary: documents.length })
  }
  for (const { external, id } of protocols) {
    const { error: protocolError } = await admin.from('recursos')
      .update({ numero_protocolo: external, updated_at: nowIso() })
      .eq('tenant_id', queue.tenant_id).eq('conciliacao_id', id)
      .eq('numero_protocolo', external.slice(-8))
    if (protocolError) throw protocolError
  }
  const applied: any[] = []
  for (const { group, incoming, previous, reissues, boundary } of prepared) {
    const conciliation = group.conciliation
    const metadata = asObject(conciliation.metadata)
    const provisionalPayment = Boolean(metadata?.pagamento_confirmado_usuario?.aguardando_demonstrativo)
    const trulyNew = mergePaymentHistory([], incoming).filter(item => !previous.some(old => samePaymentMovement(old, item)))
    let demonstratives = mergePaymentHistory(previous.slice(0, boundary), incoming)
    let history = mergePaymentHistory(previous.slice(boundary), incoming)
    const previousUnique = mergePaymentHistory([], previous)
    const completeHistory = mergePaymentHistory(demonstratives, history)
    const newPaid = trulyNew.reduce((sum, item) => sum + Math.max(0, asNumber(item.valor_pago)), 0)
    const newProductionPaid = trulyNew.filter((item) => String(item.tipo_pagamento_tiss || '') !== '2').reduce((sum, item) => sum + Math.max(0, asNumber(item.valor_pago)), 0)
    const incomingPaid = incoming.reduce((sum, item) => sum + Math.max(0, asNumber(item.valor_pago)), 0)
    const incomingProductionPaid = incoming.filter((item) => String(item.tipo_pagamento_tiss || '') !== '2').reduce((sum, item) => sum + Math.max(0, asNumber(item.valor_pago)), 0)
    const paymentDate = [...incoming.map((item) => validDate(item.data_pagamento)).filter(Boolean)].sort().at(-1) || null
    const returnedGlosa = incoming.reduce((sum, item) => sum + Math.max(0, asNumber(item.valor_glosa)), 0)
    const hasFinancialDetail = incoming.some((item) =>
      asNumber(item.valor_processado) > 0 || asNumber(item.valor_pago) > 0 || asNumber(item.valor_glosa) > 0
    )
    const reissueOnly = reissues.length > 0 && trulyNew.length === 0
    const replaceProvisional = !reissueOnly && provisionalPayment && hasFinancialDetail
    const productionEvidence = reissueOnly ? null : consolidateProductionEvidence(conciliation, previousUnique, completeHistory, incoming)
    const nextPaid = productionEvidence?.paid ?? (replaceProvisional ? incomingPaid : asNumber(conciliation.valor_pago) + newPaid)
    const nextProductionPaid = productionEvidence?.productionPaid ?? (replaceProvisional ? incomingProductionPaid : asNumber(conciliation.valor_pago_sem_recurso) + newProductionPaid)
    const initialGlosaFromHistory = completeHistory.filter(m => ['1', '3'].includes(String(m.tipo_pagamento_tiss || ''))).reduce((sum,m) => sum + Math.max(0, asNumber(m.valor_glosa)), 0)
    const nextGlosa = productionEvidence?.complete ? productionEvidence.glosa : Math.max(asNumber(conciliation.valor_glosa), initialGlosaFromHistory, incoming.some(m => !m.tipo_pagamento_tiss) ? returnedGlosa : 0)

    // A source-backed complete production ledger replaces overlapping manual/
    // legacy aggregates, keeping the original material for audit.
    const taxUpdate = productionEvidence
      ? consolidatePaymentTaxes(conciliation, [], productionEvidence.authoritative, [], productionEvidence.complete)
      : consolidatePaymentTaxes(conciliation, previousUnique, completeHistory, trulyNew, replaceProvisional)
    if (productionEvidence?.complete) {
      demonstratives = productionEvidence.authoritative
      history = productionEvidence.authoritative
    }
    const { data: changed, error: updateError } = await admin.from('conciliacoes').update({
      ...taxUpdate,
      valor_pago: nextPaid,
      valor_pago_sem_recurso: nextProductionPaid,
      // data_pagamento belongs to the forecast. Only the actual date comes from XML.
      ...(!reissueOnly ? {
        valor_glosa: nextGlosa,
        valor_glosa_original: productionEvidence?.complete ? nextGlosa : Math.max(asNumber(conciliation.valor_glosa_original), nextGlosa),
        data_pagamento_realizada: paymentDate || undefined,
        status: nextGlosa > 0 ? 'conciliada_com_glosa' : (nextPaid > 0 ? 'conciliada' : conciliation.status),
      } : {}),
      historico_pagamentos: history,
      metadata: {
        ...metadata,
        ...(reissues.length ? { reemissoes_pagamento_tiss: [...asArray(metadata.reemissoes_pagamento_tiss), ...reissues] } : {}),
        demonstrativos_pagamento: demonstratives,
        ...(productionEvidence?.complete && productionEvidence.legacy.length ? {
          historico_pagamentos_substituidos_tiss: [...asArray(metadata.historico_pagamentos_substituidos_tiss), ...productionEvidence.legacy],
          consolidacao_pagamento_tiss: { origem: 'xml_guias_valores_conferidos', data: nowIso(), valor_pago: nextPaid, valor_glosa: nextGlosa },
        } : {}),
        ...(isDental ? { demonstrativos_pagamento_odontologico: mergePaymentHistory(asArray(metadata.demonstrativos_pagamento_odontologico), incoming) } : {}),
        ...(replaceProvisional ? {
          pagamento_confirmado_usuario: {
            ...asObject(metadata.pagamento_confirmado_usuario),
            aguardando_demonstrativo: false,
            substituido_por_tiss_em: nowIso(),
            tiss_mensagem_id: queue.id,
            numero_demonstrativo: normalized.numero_demonstrativo || null,
            valor_pago_tiss: nextPaid,
            valor_glosa_tiss: nextGlosa,
          },
        } : {}),
        ultimo_retorno_tiss_em: nowIso(), ultimo_demonstrativo_pagamento_tiss: normalized.numero_demonstrativo || null,
      },
      updated_at: nowIso(),
    }).eq('id', conciliation.id).eq('tenant_id', queue.tenant_id).eq('updated_at', conciliation.updated_at)
      .select('id').maybeSingle()
    if (updateError) throw updateError
    if (!changed) throw new Error('A conciliação foi alterada durante a importação. Confira o histórico antes de tentar novamente.')

    const scopedPayload = paymentGroupPayload(payload, group.movements, paymentDate)
    const guidePayment = await applyPaymentGuides(admin, queue, conciliation, scopedPayload, paymentDate, replaceProvisional)
    const scopedNormalized = { ...normalized, numero_protocolo: scopedPayload.numero_protocolo, payload: scopedPayload }
    const demonstrative = await ensureImportedDemonstrative({ admin, queue, conciliation, normalized: scopedNormalized })
    applied.push({
      conciliacao_id: conciliation.id,
      criterio_vinculo: group.criterion,
      movimentos_novos: trulyNew.length,
      reemissoes_verificadas: reissues.length,
      pagamento_provisorio_substituido: replaceProvisional,
      valor_pago_adicionado: nextPaid - asNumber(conciliation.valor_pago),
      total_producao_reconciliado: productionEvidence?.complete === true,
      valor_pago_aplicado: nextPaid,
      valor_glosa_retorno: returnedGlosa,
      guias_pagamento_atualizadas: guidePayment.atualizadas,
      guias_pagamento_recebidas: guidePayment.recebidas,
      guias_pagamento_nao_vinculadas: guidePayment.nao_vinculadas,
      tributos_aplicados: taxUpdate,
      requer_revisao: guidePayment.nao_vinculadas > 0 || unallocated.length > 0 || productionEvidence?.requiresReview === true,
      demonstrativo_importado_id: demonstrative.id,
    })
  }
  return {
    tipo: isDental ? 'pagamento_odontologico' : 'pagamento',
    conciliacoes: applied.map((item) => item.conciliacao_id),
    aplicacoes: applied,
    movimentos_ignorados_fora_escopo: skippedOutsideScope,
    debitos_creditos_sem_rateio: unallocated,
    requer_revisao: applied.some(item => item.requer_revisao),
    escopo_conciliacoes: allowedSet.size ? [...allowedSet] : [],
  }
}

async function applyDemonstrativeSituation(admin: any, queue: any, normalized: any) {
  const payload = asObject(normalized.payload)
  const candidates = await loadConciliationCandidates(admin, queue.tenant_id, queue.convenio_id)
  let resolved: any = null
  try {
    resolved = resolveConciliation({ candidates, explicitId: queue.conciliacao_id, protocol: normalized.numero_protocolo || payload.numero_protocolo })
  } catch {
    resolved = null
  }
  const entry = {
    origem: 'webservice_tiss', tiss_mensagem_id: queue.id, versao_tiss: normalized.versao_tiss,
    tipo_demonstrativo_ans: payload.tipo_demonstrativo_ans || null, tipo_demonstrativo: payload.tipo_demonstrativo || null,
    tipo_demonstrativo_label: payload.tipo_demonstrativo_label || null, numero_protocolo: normalized.numero_protocolo || payload.numero_protocolo || null,
    protocolo_solicitacao_demonstrativo: payload.protocolo_solicitacao_demonstrativo || null, data_situacao: payload.data_situacao || null,
    status: payload.status || null, status_label: payload.status_label || null, terminal: Boolean(payload.terminal), sucesso: Boolean(payload.sucesso), storage_path: queue.storage_path,
  }
  if (!resolved) return { tipo: 'situacao_demonstrativo', conciliacoes: [], vinculado: false, status: entry.status, status_label: entry.status_label, tipo_demonstrativo: entry.tipo_demonstrativo, detalhe: 'Situação preservada na fila TISS; não houve conciliação única para vínculo automático.' }
  const metadata = asObject(resolved.row.metadata)
  const history = appendUnique(asArray(metadata.situacoes_demonstrativos_tiss), [entry], (item) => String(item?.tiss_mensagem_id || `${item?.protocolo_solicitacao_demonstrativo || ''}|${item?.numero_protocolo || ''}|${item?.status || ''}`))
  const { error } = await admin.from('conciliacoes').update({ metadata: { ...metadata, situacoes_demonstrativos_tiss: history, ultimo_status_demonstrativo_tiss: entry, ultimo_retorno_tiss_em: nowIso() }, updated_at: nowIso() }).eq('id', resolved.row.id).eq('tenant_id', queue.tenant_id)
  if (error) throw error
  return { tipo: 'situacao_demonstrativo', conciliacoes: [resolved.row.id], criterio_vinculo: resolved.criterion, vinculado: true, status: entry.status, status_label: entry.status_label, tipo_demonstrativo: entry.tipo_demonstrativo }
}

async function claimMessage(admin: any, tenantId: string, messageId: string) {
  const { data: current, error } = await admin.from('tiss_mensagens_recebidas')
    .select('id, tenant_id, convenio_id, conciliacao_id, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, hash_sha256, storage_path, status_processamento, tentativas, metadata')
    .eq('id', messageId).eq('tenant_id', tenantId).maybeSingle()
  if (error) throw error
  if (!current) throw new HttpError(404, 'Mensagem TISS não encontrada nesta organização.')
  if (current.status_processamento === 'processado') throw new HttpError(409, 'Mensagem TISS já processada.')
  if (current.status_processamento === 'ignorado') throw new HttpError(409, 'Mensagem TISS ignorada. Reative-a antes de processar.')
  if (current.status_processamento === 'processando') throw new HttpError(409, 'Mensagem TISS já está em processamento.')
  const { data: claimed, error: claimError } = await admin.from('tiss_mensagens_recebidas').update({
    status_processamento: 'processando', tentativas: asNumber(current.tentativas) + 1, erro_processamento: null,
    updated_at: nowIso(), metadata: { ...asObject(current.metadata), processamento_iniciado_em: nowIso(), processador_versao: PROCESSOR_VERSION },
  }).eq('id', messageId).eq('tenant_id', tenantId).in('status_processamento', ['pendente', 'erro'])
    .select('id, tenant_id, convenio_id, conciliacao_id, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, hash_sha256, storage_path, status_processamento, tentativas, metadata').maybeSingle()
  if (claimError) throw claimError
  if (!claimed) throw new HttpError(409, 'A mensagem TISS foi capturada por outro processamento.')
  return claimed
}

async function readPrivateXml(admin: any, queue: XmlRef) {
  const { blob } = await readTissXml(admin,queue,()=>admin.storage.from(STORAGE_BUCKET).download(queue.storage_path))
  const xml = await blob.text()
  if (!xml.trim()) throw new Error('XML armazenado está vazio.')
  return xml
}

async function processMessage(admin: any, tenantId: string, messageId: string, allowedConciliationIds: string[] = []) {
  const queue = await claimMessage(admin, tenantId, messageId)
  try {
    const xml = await readPrivateXml(admin, queue)
    const expectedType = String(asObject(queue.metadata).tipo_esperado || '').trim()
    const supported = Object.values(TISS_RETURN_TYPES)
    const queueType = supported.includes(queue.tipo_mensagem) ? queue.tipo_mensagem : supported.includes(expectedType) ? expectedType : undefined
    const normalized = normalizeTissReturnXml(xml, { version: queue.versao_tiss || undefined, type: queueType })
    const queueMetadata = asObject(queue.metadata)
    const transportHttpStatus = Number(queueMetadata.http_status ?? 200)
    const transportClassification = String(queueMetadata.classificacao_retorno || '').trim().toLowerCase()
    const transportBlocked = transportHttpStatus >= 400 || transportClassification === 'erro_operadora'
    // Validação XSD antes de qualquer aplicação. Apenas desvios conhecidos de
    // descrição de débito/crédito e situação de protocolo admitem projeção revalidada.
    // O processamento usa o XML original; outros erros continuam impeditivos.
    const isSoapFault = /<(?:[A-Za-z0-9_.-]+:)?Fault\b/i.test(xml)
    const schemaValidation = normalized.tipo_mensagem === TISS_RETURN_TYPES.ERRO_NEGOCIO && isSoapFault
      ? {
          validated: false,
          version: normalized.versao_tiss || null,
          schema: 'SOAP Fault (resposta operacional, sem conteúdo financeiro)',
          source_manifest_sha256: null,
          reason: 'SOAP Fault não é uma mensagem financeira TISS e foi preservado apenas como erro operacional.',
        }
      : validateIncomingTissReturn(xml, normalized.versao_tiss, normalized.tipo_mensagem, validateTissPayload)
    let application: any
    if (transportBlocked && normalized.tipo_mensagem !== TISS_RETURN_TYPES.ERRO_NEGOCIO) {
      const payload = asObject(normalized.payload)
      application = {
        tipo: 'erro_operadora',
        alteracao_financeira: false,
        somente_informativo: false,
        requer_acao_humana: true,
        http_status: transportHttpStatus,
        classificacao_retorno: transportClassification || 'erro_operadora',
        numero_protocolo: normalized.numero_protocolo || payload.numero_protocolo || null,
        numero_lote: payload.numero_lote || null,
        codigo_erro: payload.codigo_erro || null,
        descricao_erro: payload.descricao_erro || queueMetadata.motivo_classificacao || `Resposta HTTP ${transportHttpStatus}; nenhum valor financeiro foi aplicado.`,
        conciliacoes: [],
      }
    }
    else if (normalized.tipo_mensagem === TISS_RETURN_TYPES.ANALISE_CONTA) {
      const payload = asObject(normalized.payload)
      const analysisGroups = asArray(payload.analises)
      if (analysisGroups.length > 1) {
        const applications: any[] = []
        const multiQueue = { ...queue, conciliacao_id: null }
        for (const rawGroup of analysisGroups) {
          const group = asObject(rawGroup)
          const scopedPayload = {
            ...payload,
            situacao_protocolo: group.situacao_protocolo || null,
            numero_protocolo: group.numero_protocolo || null,
            numero_lote: group.numero_lote || null,
            totais: asObject(group.totais),
            guias: asArray(group.guias),
            glosas: asArray(group.glosas),
            glosa_divergente: Boolean(group.glosa_divergente),
            analises: [group],
          }
          const scopedNormalized = { ...normalized, numero_protocolo: group.numero_protocolo || null, payload: scopedPayload }
          applications.push(await applyAnalysisReturn(admin, multiQueue, scopedNormalized))
        }
        application = {
          tipo: 'analise_conta',
          conciliacoes: [...new Set(applications.flatMap((item) => asArray(item?.conciliacoes)))],
          aplicacoes: applications,
        }
      } else {
        application = await applyAnalysisReturn(admin, queue, normalized)
      }
    }
    else if (normalized.tipo_mensagem === TISS_RETURN_TYPES.STATUS_PROTOCOLO) {
      const payload = asObject(normalized.payload)
      application = {
        tipo: 'status_protocolo',
        fonte: 'status_protocolo_tiss',
        numero_protocolo: payload.numero_protocolo || normalized.numero_protocolo || null,
        numero_lote: payload.numero_lote || null,
        status: payload.status || null,
        status_label: payload.status_label || null,
        terminal: Boolean(payload.terminal),
        sucesso: Boolean(payload.sucesso),
        valor_total_lote_informativo: Number(payload.valor_total_lote_informativo || 0),
        quantidade_guias_consultadas: asArray(payload.guias).length,
        conciliacoes: [],
        alteracao_financeira: false,
      }
    }
        else if ([TISS_RETURN_TYPES.PAGAMENTO, TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO].includes(normalized.tipo_mensagem)) application = await applyPaymentReturn(admin, queue, normalized, allowedConciliationIds)
    else if (normalized.tipo_mensagem === TISS_RETURN_TYPES.SITUACAO_DEMONSTRATIVO_RETORNO) application = await applyDemonstrativeSituation(admin, queue, normalized)
    else if ([TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA, TISS_RETURN_TYPES.STATUS_RECURSO_GLOSA].includes(normalized.tipo_mensagem)) application = await applyResourceReturnGroups({ admin, queue, normalized, xml })
    else if ([TISS_RETURN_TYPES.RETORNO_TECNICO_INFORMATIVO, TISS_RETURN_TYPES.ERRO_NEGOCIO].includes(normalized.tipo_mensagem)) application = {
      tipo: normalized.tipo_mensagem,
      somente_informativo: normalized.tipo_mensagem === TISS_RETURN_TYPES.RETORNO_TECNICO_INFORMATIVO,
      alteracao_financeira: false,
      numero_protocolo: normalized.numero_protocolo || normalized.payload?.numero_protocolo || null,
      numero_lote: normalized.payload?.numero_lote || null,
      codigo_erro: normalized.payload?.codigo_erro || null,
      descricao_erro: normalized.payload?.descricao_erro || null,
    }
    else throw new Error(`Tipo TISS ainda não aplicável pelo processador: ${normalized.tipo_mensagem}.`)

    const completedAt = nowIso()
    const summaryPayload = asObject(normalized.payload)
    const summaryRawTotals = asObject(summaryPayload.totais)
    const isAnalysisMessage = normalized.tipo_mensagem === TISS_RETURN_TYPES.ANALISE_CONTA
    const summaryAnalysisPending = isAnalysisMessage && (
      !isTissAnalysisFinalized(summaryPayload.situacao_protocolo) ||
      asArray(summaryPayload.guias).some((guide) => !isTissAnalysisFinalized(asObject(guide).situacao_guia))
    )
    const summaryGlosaDivergente = isAnalysisMessage && Boolean(summaryPayload.glosa_divergente)
    const summaryGlosaBlocked = summaryAnalysisPending || summaryGlosaDivergente
    const summaryFinancialBlocked = summaryGlosaBlocked || transportBlocked
    const summaryTotals = (isAnalysisMessage || transportBlocked) ? {
      ...summaryRawTotals,
      valor_glosa: summaryFinancialBlocked ? 0 : asNumber(summaryRawTotals.valor_glosa),
      valor_glosa_informado_operadora: asNumber(summaryRawTotals.valor_glosa),
      valor_glosa_aplicavel: summaryFinancialBlocked ? 0 : asNumber(summaryRawTotals.valor_glosa),
    } : summaryRawTotals
    const summary = {
      versao_tiss: normalized.versao_tiss, tipo_mensagem: normalized.tipo_mensagem,
      numero_protocolo: normalized.numero_protocolo || null, numero_demonstrativo: normalized.numero_demonstrativo || null,
      numero_lote: normalized.payload?.numero_lote || null,
      totais: summaryTotals,
      totais_operacionais: !summaryFinancialBlocked && [TISS_RETURN_TYPES.PAGAMENTO,TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO].includes(normalized.tipo_mensagem)
        ? summaryPayload.totais_operacionais || null : null,
      ...(isAnalysisMessage || transportBlocked ? {
        totais_informados_operadora: summaryRawTotals,
        analise_pendente: summaryAnalysisPending,
        glosa_divergente: summaryGlosaDivergente,
        glosa_requer_revisao: summaryGlosaBlocked,
        retorno_financeiro_bloqueado_por_transporte: transportBlocked,
      } : {}),
      debitos_creditos: asArray(normalized.payload?.debitos_creditos),
      data_pagamento: normalized.payload?.data_pagamento || null,
      quantidade_guias: asArray(normalized.payload?.guias).length,
      quantidade_glosas: summaryFinancialBlocked ? 0 : asArray(normalized.payload?.glosas).length,
      quantidade_glosas_informadas_operadora: asArray(normalized.payload?.glosas).length,
      quantidade_movimentos: asArray(normalized.payload?.movimentos).length,
      quantidade_analises: asArray(normalized.payload?.analises).length,
      quantidade_grupos_recurso: Number(application?.grupos_processados || 0),
      validacao_xsd_ans: { validado: schemaValidation.validated, projecao_validada: schemaValidation.projection_validated === true, ajustes: schemaValidation.adjustments || [], versao: schemaValidation.version, schema: schemaValidation.schema, source_manifest_sha256: schemaValidation.source_manifest_sha256, motivo: schemaValidation.reason || null },
      quantidade_itens_recurso: asArray(normalized.payload?.itens).length, status_demonstrativo: normalized.payload?.status || null,
      status_demonstrativo_label: normalized.payload?.status_label || null, tipo_demonstrativo_ans: normalized.payload?.tipo_demonstrativo_ans || null,
    }
    const { data, error } = await admin.from('tiss_mensagens_recebidas').update({
      status_processamento: 'processado', versao_tiss: normalized.versao_tiss, tipo_mensagem: normalized.tipo_mensagem,
      numero_protocolo: normalized.numero_protocolo || queue.numero_protocolo || null,
      numero_demonstrativo: normalized.numero_demonstrativo || queue.numero_demonstrativo || null,
      processado_em: completedAt, erro_processamento: null, updated_at: completedAt,
      metadata: { ...asObject(queue.metadata), processador_versao: PROCESSOR_VERSION, processamento_concluido_em: completedAt, resumo_normalizado: summary, aplicacao: application, ...(application?.requer_revisao ? { requer_acao_humana: true } : {}) },
    }).eq('id', queue.id).eq('tenant_id', queue.tenant_id).eq('status_processamento', 'processando')
      .select('id, status_processamento, tentativas, processado_em, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, metadata').single()
    if (error) throw error
    return data
  } catch (error) {
    const rawMessage = error instanceof Error
      ? error.message
      : error && typeof error === 'object'
        ? [error?.message, error?.details, error?.hint, error?.code].filter(Boolean).join(' | ')
        : String(error || '')
    const message = (rawMessage || 'Falha ao processar retorno TISS.').slice(0, 2000)
    const originalMetadata = asObject(queue.metadata)
    const diagnostic = asObject(originalMetadata.diagnostico_retorno)
    const tags = asArray(diagnostic.tags).map(String)
    const headerOnly = diagnostic.raiz === 'demonstrativoRetornoWS'
      && tags.includes('cabecalho') && tags.includes('hash')
      && tags.every(tag => ['demonstrativoRetornoWS','cabecalho','identificacaoTransacao','tipoTransacao','sequencialTransacao','dataRegistroTransacao','horaRegistroTransacao','origem','registroANS','destino','identificacaoPrestador','codigoPrestadorNaOperadora','Padrao','hash'].includes(tag))
      && ['DEMONSTRATIVO_PAGAMENTO','DEMONSTRATIVO_ANALISE_CONTA'].includes(String(diagnostic.tipo_transacao))
      && Number(originalMetadata.http_status) === 200
      && /XSD/i.test(message) && /hash/i.test(message) && /demonstrativoRetorno/i.test(message)
    await admin.from('tiss_mensagens_recebidas').update({
      status_processamento: 'erro', erro_processamento: message, updated_at: nowIso(),
      metadata: { ...originalMetadata, ...(headerOnly ? { classificacao_retorno: 'retorno_sem_demonstrativo', motivo_classificacao: 'A operadora respondeu sem enviar o demonstrativo obrigatório.', aplicacao: { tipo: 'retorno_sem_demonstrativo', alteracao_financeira: false }, requer_acao_humana: true } : {}), processamento_falhou_em: nowIso(), processador_versao: PROCESSOR_VERSION },
    }).eq('id', queue.id).eq('tenant_id', queue.tenant_id)
    throw error instanceof HttpError ? error : new HttpError(422, message)
  }
}

async function verifyInternalSyncKey(admin: any, req: Request) {
  const key = String(req.headers.get('x-medsync-sync-key') || '').trim()
  if (!key) return false
  const { data, error } = await admin.rpc('verify_tiss_sync_key', { p_key: key })
  if (error || data !== true) throw new HttpError(403, 'Chave interna de sincronização inválida.')
  return true
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    try { assertAllowedOrigin(req); return new Response(null, { status: 204, headers: corsHeadersForRequest(req) }) }
    catch (error) { return errorResponse(error, req) }
  }
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Método não permitido.' }, 405, req)
  try {
    assertAllowedOrigin(req)
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || ''
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || ''
    if (!supabaseUrl || !serviceRoleKey) throw new HttpError(500, 'Configuração interna do Supabase indisponível.')
    const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })
    const body = await req.json().catch(() => ({}))
    const messageId = String(body?.mensagem_id || '').trim()
    if (!messageId) throw new HttpError(400, 'mensagem_id é obrigatório.')
    const internal = await verifyInternalSyncKey(admin, req)
    const allowedConciliationIds = asArray(body?.conciliacao_ids_permitidas)
      .map((value) => String(value || '').trim())
      .filter((value) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value))
      .slice(0, 200)
    if (allowedConciliationIds.length && !internal) throw new HttpError(403, 'Escopo seletivo de pagamento é permitido apenas no processamento interno.')
    let tenantId = ''
    if (internal) {
      const { data, error } = await admin.from('tiss_mensagens_recebidas').select('tenant_id').eq('id', messageId).maybeSingle()
      if (error) throw error
      if (!data?.tenant_id) throw new HttpError(404, 'Mensagem TISS não encontrada para processamento interno.')
      tenantId = String(data.tenant_id)
    } else {
      const { profile } = await requireActiveProfile(req, admin)
      requireRole(profile, ADMIN_ROLES)
      tenantId = profile.tenant_id
    }
    return jsonResponse({ success: true, data: await processMessage(admin, tenantId, messageId, allowedConciliationIds) }, 200, req)
  } catch (error) {
    return errorResponse(error, req)
  }
})
