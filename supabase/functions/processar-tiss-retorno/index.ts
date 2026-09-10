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
  normalizeTissReturnXml,
  TISS_RETURN_TYPES,
} from '../_shared/tiss-return.ts'

const ADMIN_ROLES = ['admin_grupo']
const STORAGE_BUCKET = 'anexos'
const PROCESSOR_VERSION = '2026-09-06.3'

const nowIso = () => new Date().toISOString()
const asNumber = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0
const asObject = (value: unknown): Record<string, any> => (
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, any> : {}
)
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
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, '')

const normalizeLotReference = (value: unknown) => {
  const source = compactLot(value)
  if (!source) return ''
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

const normalizeLot = (value: unknown) => parseLotIdentity(value).canonical

const validDate = (value: unknown) => {
  const text = String(value ?? '').trim()
  if (!text) return null
  const candidate = /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : text.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? candidate : null
}

const semanticPaymentKey = (item: Record<string, any>, numeroDemonstrativo = '') => [
  normalizeIdentifier(numeroDemonstrativo || item.numero_demonstrativo),
  normalizeIdentifier(item.numero_protocolo),
  normalizeLot(item.numero_lote),
  String(item.data_pagamento || ''),
  String(item.tipo_pagamento_tiss || ''),
  asNumber(item.valor_liberado ?? item.valor_pago).toFixed(2),
].join('|')

const appendUnique = (
  current: any[],
  incoming: any[],
  keyOf: (item: any) => string,
) => {
  const map = new Map<string, any>()
  for (const item of [...current, ...incoming]) {
    const key = keyOf(item)
    if (key) map.set(key, item)
  }
  return [...map.values()]
}

const protocolsFromConciliation = (row: Record<string, any>) => {
  const metadata = asObject(row.metadata)
  const metadataProtocols = asArray(metadata.protocolos).map((item) => (
    typeof item === 'object' ? item?.numero : item
  ))
  return [
    row.protocolo,
    metadata.protocolo,
    metadata.numero_protocolo,
    asObject(metadata.xml_processado).numero_protocolo,
    ...metadataProtocols,
  ].map(normalizeIdentifier).filter(Boolean)
}

const lotIdentitiesFromConciliation = (row: Record<string, any>) => {
  const metadata = asObject(row.metadata)
  return [
    row.numero_lote,
    metadata.numero_lote,
    metadata.lote,
    metadata.pre_nota,
    metadata.preNota,
    asObject(metadata.xml_processado).numero_lote,
  ].map(parseLotIdentity).filter((item) => item.reference)
}

const lotMatchesConciliation = (row: Record<string, any>, incomingLot: unknown) => {
  const incoming = parseLotIdentity(incomingLot)
  if (!incoming.reference) return false
  return lotIdentitiesFromConciliation(row).some((candidate) => (
    candidate.reference === incoming.reference && (!incoming.type || candidate.type === incoming.type)
  ))
}

async function loadConciliationCandidates(admin: any, tenantId: string, convenioId: string) {
  const { data, error } = await admin
    .from('conciliacoes')
    .select('id, tenant_id, unidade_id, convenio_id, numero_lote, protocolo, data_pagamento, valor_cobrado, valor_pago, valor_glosa, valor_recurso, valor_recurso_deferido, valor_recurso_indeferido, valor_recurso_em_aberto, valor_glosa_original, valor_pago_sem_recurso, status, metadata, historico_pagamentos')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
    .limit(2000)
  if (error) throw error
  return data || []
}

function resolveConciliation({
  candidates,
  explicitId,
  protocol,
  lot,
}: {
  candidates: Record<string, any>[]
  explicitId?: string | null
  protocol?: unknown
  lot?: unknown
}) {
  const normalizedProtocol = normalizeIdentifier(protocol)
  const incomingLot = parseLotIdentity(lot)

  if (explicitId) {
    const explicit = candidates.filter((row) => String(row.id) === String(explicitId))
    if (explicit.length === 1) {
      const row = explicit[0]
      if (normalizedProtocol && !protocolsFromConciliation(row).includes(normalizedProtocol)) {
        throw new Error('Conciliação vinculada não corresponde ao protocolo informado no retorno TISS.')
      }
      if (incomingLot.reference && !lotMatchesConciliation(row, lot)) {
        throw new Error('Conciliação vinculada não corresponde ao lote/pré-nota informado no retorno TISS.')
      }
      return { row, criterion: 'conciliacao_id' }
    }
    if (explicit.length > 1) throw new Error('Conciliação explícita duplicada no conjunto de candidatos.')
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
  if (matches.length > 1 && criteria.length) {
    throw new Error(`Retorno TISS ambíguo: ${matches.length} conciliações atendem ao critério ${criteria.join('+')}.`)
  }
  throw new Error('Não foi possível localizar uma conciliação única para o retorno TISS.')
}

async function ensureImportedDemonstrative({
  admin,
  queue,
  conciliation,
  normalized,
  xml,
}: any) {
  const number = String(normalized.numero_demonstrativo || `TISS-${String(queue.hash_sha256).slice(0, 16)}`)
  const { data: existing, error: existingError } = await admin
    .from('demonstrativos_importados')
    .select('id, metadata')
    .eq('tenant_id', queue.tenant_id)
    .eq('conciliacao_id', conciliation.id)
    .eq('numero_demonstrativo', number)
    .limit(20)
  if (existingError) throw existingError

  const already = (existing || []).find((row: any) => asObject(row.metadata).tiss_mensagem_id === queue.id)
  if (already) return { id: already.id, duplicate: true }

  const payload = normalized.payload || {}
  const totals = payload.totais || {}
  const isPayment = [TISS_RETURN_TYPES.PAGAMENTO, TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO].includes(normalized.tipo_mensagem)
  const { data, error } = await admin
    .from('demonstrativos_importados')
    .insert({
      tenant_id: queue.tenant_id,
      conciliacao_id: conciliation.id,
      numero_demonstrativo: number,
      data_emissao: validDate(payload.data_emissao),
      data_pagamento: validDate(payload.data_pagamento),
      total_lotes: isPayment ? Math.max(1, asArray(payload.movimentos).length) : 1,
      total_guias: asArray(payload.guias).length,
      valor_total: asNumber(totals.valor_liberado || totals.valor_recebido || totals.valor_informado),
      xml_original: null,
      metadata: {
        origem: 'webservice_tiss',
        tiss_mensagem_id: queue.id,
        tiss_hash_sha256: queue.hash_sha256,
        tiss_storage_path: queue.storage_path,
        versao_tiss: normalized.versao_tiss,
        tipo_mensagem: normalized.tipo_mensagem,
        tipo_demonstrativo_ans: payload.tipo_demonstrativo_ans || null,
        numero_protocolo: normalized.numero_protocolo || null,
        totais: totals,
        xml_preservado_storage_privado: Boolean(xml),
      },
    })
    .select('id')
    .single()
  if (error) throw error
  return { id: data.id, duplicate: false }
}

const statusWithGlosa = (current: string, hasPayment: boolean) => {
  if (['conciliada', 'conciliada_com_glosa'].includes(current) || hasPayment) return 'conciliada_com_glosa'
  return 'com_glosa'
}

async function applyAnalysisReturn(admin: any, queue: any, normalized: any, xml: string) {
  const candidates = await loadConciliationCandidates(admin, queue.tenant_id, queue.convenio_id)
  const payload = normalized.payload || {}
  const resolved = resolveConciliation({
    candidates,
    explicitId: queue.conciliacao_id,
    protocol: normalized.numero_protocolo || payload.numero_protocolo,
    lot: payload.numero_lote,
  })
  const conciliation = resolved.row
  const metadata = asObject(conciliation.metadata)
  const totalGlosa = Math.max(0, asNumber(payload?.totais?.valor_glosa))

  const analysisEntry = {
    origem: 'webservice_tiss',
    tiss_mensagem_id: queue.id,
    numero_demonstrativo: normalized.numero_demonstrativo || null,
    numero_protocolo: normalized.numero_protocolo || null,
    versao_tiss: normalized.versao_tiss,
    data_emissao: payload.data_emissao || null,
    valor_informado: asNumber(payload?.totais?.valor_informado),
    valor_processado: asNumber(payload?.totais?.valor_processado),
    valor_liberado: asNumber(payload?.totais?.valor_liberado),
    valor_glosa: totalGlosa,
    storage_path: queue.storage_path,
  }

  const analysisHistory = appendUnique(
    asArray(metadata.demonstrativos_analise_tiss),
    [analysisEntry],
    (item) => String(item?.tiss_mensagem_id || `${item?.numero_demonstrativo || ''}|${item?.numero_protocolo || ''}`),
  )
  const trackedGlosa = analysisHistory.reduce((sum, item) => sum + Math.max(0, asNumber(item?.valor_glosa)), 0)
  const effectiveGlosa = Math.max(asNumber(conciliation.valor_glosa), trackedGlosa, totalGlosa)

  const { error: updateError } = await admin
    .from('conciliacoes')
    .update({
      valor_glosa: effectiveGlosa,
      valor_glosa_original: Math.max(asNumber(conciliation.valor_glosa_original), effectiveGlosa),
      status: effectiveGlosa > 0
        ? statusWithGlosa(String(conciliation.status || ''), asNumber(conciliation.valor_pago) > 0)
        : conciliation.status,
      metadata: {
        ...metadata,
        demonstrativos_analise_tiss: analysisHistory,
        ultimo_retorno_tiss_em: nowIso(),
      },
      updated_at: nowIso(),
    })
    .eq('id', conciliation.id)
    .eq('tenant_id', queue.tenant_id)
  if (updateError) throw updateError

  const existingGlosasResponse = await admin
    .from('glosas')
    .select('id, metadata')
    .eq('tenant_id', queue.tenant_id)
    .eq('conciliacao_id', conciliation.id)
    .limit(5000)
  if (existingGlosasResponse.error) throw existingGlosasResponse.error
  const existingKeys = new Set((existingGlosasResponse.data || []).map((row: any) => asObject(row.metadata).tiss_item_key).filter(Boolean))

  let glosaItems = asArray(payload.glosas).filter((item) => asNumber(item?.valor_glosa) > 0)
  if (!glosaItems.length && totalGlosa > 0) {
    glosaItems = [{
      sequencial_item: 'TOTAL',
      codigo_glosa: null,
      descricao_procedimento: 'Glosa total do demonstrativo sem detalhamento de item reconhecido',
      valor_glosa: totalGlosa,
      sem_detalhamento: true,
    }]
  }

  const inserts: any[] = []
  for (const item of glosaItems) {
    const key = [
      queue.id,
      item.sequencial_item || '',
      item.codigo_glosa || '',
      item.codigo_procedimento || '',
      asNumber(item.valor_glosa).toFixed(2),
    ].join('|')
    if (existingKeys.has(key)) continue
    existingKeys.add(key)
    inserts.push({
      tenant_id: queue.tenant_id,
      conciliacao_id: conciliation.id,
      unidade_id: conciliation.unidade_id,
      convenio_id: queue.convenio_id,
      codigo_glosa: item.codigo_glosa || null,
      descricao: item.descricao_procedimento || null,
      motivo: item.codigo_glosa ? `Glosa TISS ${item.codigo_glosa}` : 'Glosa informada no demonstrativo TISS',
      valor: Math.max(0, asNumber(item.valor_glosa)),
      status: 'pendente',
      data_identificacao: validDate(payload.data_emissao) || new Date().toISOString().slice(0, 10),
      metadata: {
        origem: 'webservice_tiss',
        tiss_mensagem_id: queue.id,
        tiss_item_key: key,
        numero_demonstrativo: normalized.numero_demonstrativo || null,
        numero_protocolo: normalized.numero_protocolo || null,
        versao_tiss: normalized.versao_tiss,
        sequencial_item: item.sequencial_item || null,
        codigo_tabela: item.codigo_tabela || null,
        codigo_procedimento: item.codigo_procedimento || null,
        valor_informado: asNumber(item.valor_informado),
        valor_processado: asNumber(item.valor_processado),
        valor_liberado: asNumber(item.valor_liberado),
        sem_detalhamento: Boolean(item.sem_detalhamento),
      },
    })
  }
  if (inserts.length) {
    const { error } = await admin.from('glosas').insert(inserts)
    if (error) throw error
  }

  const demonstrative = await ensureImportedDemonstrative({ admin, queue, conciliation, normalized, xml })

  return {
    tipo: 'analise_conta',
    conciliacoes: [conciliation.id],
    criterio_vinculo: resolved.criterion,
    demonstrativo_importado_id: demonstrative.id,
    glosas_inseridas: inserts.length,
    valor_glosa: effectiveGlosa,
  }
}

async function applyPaymentReturn(admin: any, queue: any, normalized: any, xml: string) {
  const candidates = await loadConciliationCandidates(admin, queue.tenant_id, queue.convenio_id)
  const payload = normalized.payload || {}
  const isDental = normalized.tipo_mensagem === TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO
  const rawMovements = asArray(payload.movimentos)
  const movements = rawMovements.length ? rawMovements : [{
    numero_protocolo: normalized.numero_protocolo || payload.numero_protocolo,
    numero_lote: payload.numero_lote,
    tipo_pagamento_tiss: payload.tipo_pagamento_tiss || (isDental ? '3' : ''),
    data_pagamento: payload.data_pagamento,
    valor_informado: asNumber(payload?.totais?.valor_informado),
    valor_processado: asNumber(payload?.totais?.valor_processado),
    valor_liberado: asNumber(payload?.totais?.valor_liberado || payload?.totais?.valor_recebido),
    valor_glosa: asNumber(payload?.totais?.valor_glosa),
  }]

  const groups = new Map<string, { conciliation: any; criterion: string; movements: any[] }>()
  for (const movement of movements) {
    const resolved = resolveConciliation({
      candidates,
      explicitId: movements.length === 1 ? queue.conciliacao_id : null,
      protocol: movement.numero_protocolo || normalized.numero_protocolo,
      lot: movement.numero_lote,
    })
    const id = String(resolved.row.id)
    const current = groups.get(id) || { conciliation: resolved.row, criterion: resolved.criterion, movements: [] }
    current.movements.push(movement)
    groups.set(id, current)
  }

  const applied: any[] = []
  for (const group of groups.values()) {
    const conciliation = group.conciliation
    const metadata = asObject(conciliation.metadata)
    const currentHistory = asArray(conciliation.historico_pagamentos)
    const currentDemonstratives = asArray(metadata.demonstrativos_pagamento)
    const currentDentalDemonstratives = asArray(metadata.demonstrativos_pagamento_odontologico)

    const incoming = group.movements.map((movement) => ({
      origem: 'webservice_tiss',
      tiss_mensagem_id: queue.id,
      numero_demonstrativo: normalized.numero_demonstrativo || null,
      numero_protocolo: movement.numero_protocolo || normalized.numero_protocolo || null,
      numero_lote: movement.numero_lote || null,
      tipo_pagamento_tiss: String(movement.tipo_pagamento_tiss || payload.tipo_pagamento_tiss || (isDental ? '3' : '')),
      tipo_demonstrativo_ans: payload.tipo_demonstrativo_ans || (isDental ? '3' : '1'),
      data_pagamento: movement.data_pagamento || payload.data_pagamento || null,
      valor_informado: asNumber(movement.valor_informado),
      valor_processado: asNumber(movement.valor_processado),
      valor_liberado: asNumber(movement.valor_liberado),
      valor_pago: asNumber(movement.valor_liberado),
      valor_glosa: asNumber(movement.valor_glosa),
      versao_tiss: normalized.versao_tiss,
      storage_path: queue.storage_path,
    })).map((item) => ({
      ...item,
      chave_movimento: semanticPaymentKey(item, normalized.numero_demonstrativo),
    }))

    const existingKeys = new Set(currentDemonstratives.map((item) => (
      String(item?.chave_movimento || semanticPaymentKey(item, item?.numero_demonstrativo || ''))
    )))
    const trulyNew = incoming.filter((item) => !existingKeys.has(item.chave_movimento))
    const demonstratives = appendUnique(
      currentDemonstratives,
      incoming,
      (item) => String(item?.chave_movimento || semanticPaymentKey(item, item?.numero_demonstrativo || '')),
    )
    const dentalDemonstratives = isDental
      ? appendUnique(
        currentDentalDemonstratives,
        incoming,
        (item) => String(item?.chave_movimento || semanticPaymentKey(item, item?.numero_demonstrativo || '')),
      )
      : currentDentalDemonstratives
    const paymentHistory = appendUnique(
      currentHistory,
      incoming,
      (item) => String(item?.chave_movimento || semanticPaymentKey(item, item?.numero_demonstrativo || '')),
    )

    const newPaid = trulyNew.reduce((sum, item) => sum + Math.max(0, asNumber(item.valor_pago)), 0)
    const newProductionPaid = trulyNew
      .filter((item) => String(item.tipo_pagamento_tiss || '') !== '2')
      .reduce((sum, item) => sum + Math.max(0, asNumber(item.valor_pago)), 0)
    const lastPaymentDate = [...incoming.map((item) => validDate(item.data_pagamento)).filter(Boolean)].sort().at(-1) || null
    const nextPaid = asNumber(conciliation.valor_pago) + newPaid
    const returnedGlosa = incoming.reduce((sum, item) => sum + Math.max(0, asNumber(item.valor_glosa)), 0)
    const nextGlosa = Math.max(asNumber(conciliation.valor_glosa), returnedGlosa)
    const hasGlosa = nextGlosa > 0

    const nextMetadata: Record<string, any> = {
      ...metadata,
      demonstrativos_pagamento: demonstratives,
      ultimo_retorno_tiss_em: nowIso(),
      ultimo_demonstrativo_pagamento_tiss: normalized.numero_demonstrativo || null,
    }
    if (isDental) {
      nextMetadata.demonstrativos_pagamento_odontologico = dentalDemonstratives
      nextMetadata.ultimo_demonstrativo_pagamento_odontologico_tiss = normalized.numero_demonstrativo || null
    }

    const { error: updateError } = await admin
      .from('conciliacoes')
      .update({
        valor_pago: nextPaid,
        valor_pago_sem_recurso: asNumber(conciliation.valor_pago_sem_recurso) + newProductionPaid,
        valor_glosa: nextGlosa,
        valor_glosa_original: Math.max(asNumber(conciliation.valor_glosa_original), nextGlosa),
        data_pagamento: lastPaymentDate || conciliation.data_pagamento,
        data_pagamento_realizada: lastPaymentDate || undefined,
        historico_pagamentos: paymentHistory,
        status: hasGlosa ? 'conciliada_com_glosa' : (nextPaid > 0 ? 'conciliada' : conciliation.status),
        metadata: nextMetadata,
        updated_at: nowIso(),
      })
      .eq('id', conciliation.id)
      .eq('tenant_id', queue.tenant_id)
    if (updateError) throw updateError

    const demonstrative = await ensureImportedDemonstrative({ admin, queue, conciliation, normalized, xml })
    applied.push({
      conciliacao_id: conciliation.id,
      criterio_vinculo: group.criterion,
      movimentos_novos: trulyNew.length,
      valor_pago_adicionado: newPaid,
      valor_glosa_retorno: returnedGlosa,
      demonstrativo_importado_id: demonstrative.id,
    })
  }

  return {
    tipo: isDental ? 'pagamento_odontologico' : 'pagamento',
    conciliacoes: applied.map((item) => item.conciliacao_id),
    aplicacoes: applied,
  }
}

async function applyDemonstrativeSituation(admin: any, queue: any, normalized: any) {
  const payload = normalized.payload || {}
  const candidates = await loadConciliationCandidates(admin, queue.tenant_id, queue.convenio_id)
  let resolved: { row: Record<string, any>; criterion: string } | null = null

  if (queue.conciliacao_id) {
    resolved = resolveConciliation({
      candidates,
      explicitId: queue.conciliacao_id,
      protocol: normalized.numero_protocolo || payload.numero_protocolo,
    })
  } else if (normalizeIdentifier(normalized.numero_protocolo || payload.numero_protocolo)) {
    const target = normalizeIdentifier(normalized.numero_protocolo || payload.numero_protocolo)
    const matches = candidates.filter((row) => protocolsFromConciliation(row).includes(target))
    if (matches.length === 1) resolved = { row: matches[0], criterion: 'protocolo' }
    if (matches.length > 1) throw new Error(`Situação de demonstrativo ambígua: ${matches.length} conciliações possuem o protocolo informado.`)
  }

  const entry = {
    origem: 'webservice_tiss',
    tiss_mensagem_id: queue.id,
    versao_tiss: normalized.versao_tiss,
    tipo_demonstrativo_ans: payload.tipo_demonstrativo_ans || null,
    tipo_demonstrativo: payload.tipo_demonstrativo || null,
    tipo_demonstrativo_label: payload.tipo_demonstrativo_label || null,
    numero_protocolo: normalized.numero_protocolo || payload.numero_protocolo || null,
    protocolo_solicitacao_demonstrativo: payload.protocolo_solicitacao_demonstrativo || null,
    data_situacao: payload.data_situacao || null,
    status: payload.status || null,
    status_label: payload.status_label || null,
    terminal: Boolean(payload.terminal),
    sucesso: Boolean(payload.sucesso),
    storage_path: queue.storage_path,
  }

  if (!resolved) {
    return {
      tipo: 'situacao_demonstrativo',
      conciliacoes: [],
      vinculado: false,
      status: entry.status,
      status_label: entry.status_label,
      tipo_demonstrativo: entry.tipo_demonstrativo,
      detalhe: 'Situação preservada na fila TISS; não houve conciliação única para vínculo automático.',
    }
  }

  const metadata = asObject(resolved.row.metadata)
  const history = appendUnique(
    asArray(metadata.situacoes_demonstrativos_tiss),
    [entry],
    (item) => String(item?.tiss_mensagem_id || `${item?.protocolo_solicitacao_demonstrativo || ''}|${item?.numero_protocolo || ''}|${item?.status || ''}`),
  )
  const { error } = await admin
    .from('conciliacoes')
    .update({
      metadata: {
        ...metadata,
        situacoes_demonstrativos_tiss: history,
        ultimo_status_demonstrativo_tiss: entry,
        ultimo_retorno_tiss_em: nowIso(),
      },
      updated_at: nowIso(),
    })
    .eq('id', resolved.row.id)
    .eq('tenant_id', queue.tenant_id)
  if (error) throw error

  return {
    tipo: 'situacao_demonstrativo',
    conciliacoes: [resolved.row.id],
    criterio_vinculo: resolved.criterion,
    vinculado: true,
    status: entry.status,
    status_label: entry.status_label,
    tipo_demonstrativo: entry.tipo_demonstrativo,
  }
}

const mapResourceStatus = (raw: unknown, deferred: number, denied: number) => {
  const text = String(raw ?? '').trim().toUpperCase()
  if (text.includes('INDEFER')) return 'indeferido'
  if (text.includes('DEFER') || deferred > 0) return 'deferido'
  if (text.includes('PROTOCO') || text.includes('ANALIS') || text.includes('PROCESS')) return 'protocolado'
  if (denied > 0 && deferred <= 0) return 'indeferido'
  return null
}

async function findResource(admin: any, queue: any, protocol: unknown) {
  const target = normalizeIdentifier(protocol)
  if (!target) throw new Error('Retorno de recurso de glosa sem número de protocolo.')

  let query = admin
    .from('recursos')
    .select('id, tenant_id, conciliacao_id, glosa_id, numero_protocolo, valor_solicitado, valor_deferido, valor_indeferido, status, metadata, parecer')
    .eq('tenant_id', queue.tenant_id)
    .limit(2000)
  if (queue.conciliacao_id) query = query.eq('conciliacao_id', queue.conciliacao_id)
  const { data, error } = await query
  if (error) throw error

  const matches = (data || []).filter((row: any) => normalizeIdentifier(row.numero_protocolo) === target)
  if (matches.length === 1) return matches[0]
  if (matches.length > 1) throw new Error(`Retorno de recurso ambíguo: ${matches.length} recursos possuem o protocolo informado.`)
  throw new Error('Nenhum recurso de glosa foi localizado para o protocolo retornado pela operadora.')
}

async function refreshResourceTotals(admin: any, tenantId: string, conciliationId: string | null) {
  if (!conciliationId) return null
  const { data: resources, error } = await admin
    .from('recursos')
    .select('valor_solicitado, valor_deferido, valor_indeferido, status')
    .eq('tenant_id', tenantId)
    .eq('conciliacao_id', conciliationId)
  if (error) throw error

  const deferred = (resources || []).reduce((sum: number, item: any) => sum + Math.max(0, asNumber(item.valor_deferido)), 0)
  const denied = (resources || []).reduce((sum: number, item: any) => sum + Math.max(0, asNumber(item.valor_indeferido)), 0)
  const requestedOpen = (resources || [])
    .filter((item: any) => !['deferido', 'indeferido'].includes(String(item.status || '')))
    .reduce((sum: number, item: any) => sum + Math.max(0, asNumber(item.valor_solicitado)), 0)

  const { error: updateError } = await admin
    .from('conciliacoes')
    .update({
      valor_recurso_deferido: deferred,
      valor_recurso_indeferido: denied,
      valor_recurso_em_aberto: requestedOpen,
      updated_at: nowIso(),
    })
    .eq('id', conciliationId)
    .eq('tenant_id', tenantId)
  if (updateError) throw updateError
  return { deferred, denied, open: requestedOpen }
}

async function applyResourceReturn(admin: any, queue: any, normalized: any) {
  const payload = normalized.payload || {}
  const protocol = normalized.numero_protocolo || payload.numero_protocolo || queue.numero_protocolo
  const resource = await findResource(admin, queue, protocol)
  const isFullResponse = normalized.tipo_mensagem === TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA
  const deferred = Math.max(0, asNumber(payload.valor_deferido))
  const denied = Math.max(0, asNumber(payload.valor_indeferido))
  const mappedStatus = mapResourceStatus(payload.status, deferred, denied)
  const metadata = asObject(resource.metadata)
  const responseEntry = {
    origem: 'webservice_tiss',
    tiss_mensagem_id: queue.id,
    versao_tiss: normalized.versao_tiss,
    tipo_mensagem: normalized.tipo_mensagem,
    numero_protocolo: protocol,
    data_resposta: payload.data_resposta || null,
    status_operadora: payload.status || null,
    valor_recursado: asNumber(payload.valor_recursado),
    valor_deferido: deferred,
    valor_indeferido: denied,
    itens: asArray(payload.itens),
    storage_path: queue.storage_path,
  }
  const responses = appendUnique(
    asArray(metadata.retornos_tiss),
    [responseEntry],
    (item) => String(item?.tiss_mensagem_id || `${item?.numero_protocolo || ''}|${item?.data_resposta || ''}|${item?.status_operadora || ''}`),
  )
  const opinions = asArray(payload.itens)
    .map((item) => String(item?.justificativa || '').trim())
    .filter(Boolean)
  const patch: Record<string, any> = {
    status: mappedStatus || resource.status,
    data_resposta: validDate(payload.data_resposta) || undefined,
    parecer: opinions.length ? [...new Set(opinions)].join(' | ').slice(0, 10000) : resource.parecer,
    metadata: {
      ...metadata,
      retornos_tiss: responses,
      ultimo_retorno_tiss_em: nowIso(),
    },
    updated_at: nowIso(),
  }
  if (isFullResponse) {
    patch.valor_deferido = deferred
    patch.valor_indeferido = denied
  }

  const { error: updateError } = await admin
    .from('recursos')
    .update(patch)
    .eq('id', resource.id)
    .eq('tenant_id', queue.tenant_id)
  if (updateError) throw updateError

  const totals = await refreshResourceTotals(admin, queue.tenant_id, resource.conciliacao_id)
  return {
    tipo: 'recurso_glosa',
    recurso_id: resource.id,
    conciliacoes: resource.conciliacao_id ? [resource.conciliacao_id] : [],
    status: mappedStatus || resource.status,
    valor_deferido: isFullResponse ? deferred : asNumber(resource.valor_deferido),
    valor_indeferido: isFullResponse ? denied : asNumber(resource.valor_indeferido),
    totais_conciliacao: totals,
  }
}

async function claimMessage(admin: any, tenantId: string, messageId: string) {
  const { data: current, error: currentError } = await admin
    .from('tiss_mensagens_recebidas')
    .select('id, tenant_id, convenio_id, conciliacao_id, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, hash_sha256, storage_path, status_processamento, tentativas, metadata')
    .eq('id', messageId)
    .eq('tenant_id', tenantId)
    .maybeSingle()
  if (currentError) throw currentError
  if (!current) throw new HttpError(404, 'Mensagem TISS não encontrada nesta organização.')
  if (current.status_processamento === 'processado') throw new HttpError(409, 'Mensagem TISS já processada.')
  if (current.status_processamento === 'ignorado') throw new HttpError(409, 'Mensagem TISS ignorada. Reative-a antes de processar.')
  if (current.status_processamento === 'processando') throw new HttpError(409, 'Mensagem TISS já está em processamento.')

  const { data: claimed, error } = await admin
    .from('tiss_mensagens_recebidas')
    .update({
      status_processamento: 'processando',
      tentativas: asNumber(current.tentativas) + 1,
      erro_processamento: null,
      updated_at: nowIso(),
      metadata: {
        ...asObject(current.metadata),
        processamento_iniciado_em: nowIso(),
        processador_versao: PROCESSOR_VERSION,
      },
    })
    .eq('id', messageId)
    .eq('tenant_id', tenantId)
    .in('status_processamento', ['pendente', 'erro'])
    .select('id, tenant_id, convenio_id, conciliacao_id, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, hash_sha256, storage_path, status_processamento, tentativas, metadata')
    .maybeSingle()
  if (error) throw error
  if (!claimed) throw new HttpError(409, 'A mensagem TISS foi capturada por outro processamento.')
  return claimed
}

async function readPrivateXml(admin: any, storagePath: string) {
  if (!storagePath) throw new Error('Mensagem TISS sem caminho do XML no Storage.')
  const { data, error } = await admin.storage.from(STORAGE_BUCKET).download(storagePath)
  if (error) throw error
  const xml = await data.text()
  if (!xml.trim()) throw new Error('XML armazenado está vazio.')
  return xml
}

async function markFailed(admin: any, queue: any, error: unknown) {
  const message = (error instanceof Error ? error.message : 'Falha ao processar retorno TISS.').slice(0, 2000)
  await admin
    .from('tiss_mensagens_recebidas')
    .update({
      status_processamento: 'erro',
      erro_processamento: message,
      updated_at: nowIso(),
      metadata: {
        ...asObject(queue.metadata),
        processamento_falhou_em: nowIso(),
        processador_versao: PROCESSOR_VERSION,
      },
    })
    .eq('id', queue.id)
    .eq('tenant_id', queue.tenant_id)
  return message
}

async function processMessage(admin: any, tenantId: string, messageId: string) {
  const queue = await claimMessage(admin, tenantId, messageId)
  try {
    const xml = await readPrivateXml(admin, queue.storage_path)
    const queueMetadata = asObject(queue.metadata)
    const expectedType = String(queueMetadata.tipo_esperado || '').trim()
    const supportedTypes = Object.values(TISS_RETURN_TYPES)
    const queueType = supportedTypes.includes(queue.tipo_mensagem)
      ? queue.tipo_mensagem
      : supportedTypes.includes(expectedType)
        ? expectedType
        : undefined
    const normalized = normalizeTissReturnXml(xml, {
      version: queue.versao_tiss || undefined,
      type: queueType,
    })

    let application: any
    if (normalized.tipo_mensagem === TISS_RETURN_TYPES.ANALISE_CONTA) {
      application = await applyAnalysisReturn(admin, queue, normalized, xml)
    } else if ([TISS_RETURN_TYPES.PAGAMENTO, TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO].includes(normalized.tipo_mensagem)) {
      application = await applyPaymentReturn(admin, queue, normalized, xml)
    } else if (normalized.tipo_mensagem === TISS_RETURN_TYPES.SITUACAO_DEMONSTRATIVO_RETORNO) {
      application = await applyDemonstrativeSituation(admin, queue, normalized)
    } else if ([TISS_RETURN_TYPES.RETORNO_RECURSO_GLOSA, TISS_RETURN_TYPES.STATUS_RECURSO_GLOSA].includes(normalized.tipo_mensagem)) {
      application = await applyResourceReturn(admin, queue, normalized)
    } else {
      throw new Error(`Tipo TISS ainda não aplicável pelo processador: ${normalized.tipo_mensagem}.`)
    }

    const completedAt = nowIso()
    const summary = {
      versao_tiss: normalized.versao_tiss,
      tipo_mensagem: normalized.tipo_mensagem,
      numero_protocolo: normalized.numero_protocolo || null,
      numero_demonstrativo: normalized.numero_demonstrativo || null,
      totais: asObject(normalized.payload?.totais),
      quantidade_guias: asArray(normalized.payload?.guias).length,
      quantidade_glosas: asArray(normalized.payload?.glosas).length,
      quantidade_movimentos: asArray(normalized.payload?.movimentos).length,
      quantidade_itens_recurso: asArray(normalized.payload?.itens).length,
      status_demonstrativo: normalized.payload?.status || null,
      status_demonstrativo_label: normalized.payload?.status_label || null,
      tipo_demonstrativo_ans: normalized.payload?.tipo_demonstrativo_ans || null,
    }

    const { data, error } = await admin
      .from('tiss_mensagens_recebidas')
      .update({
        status_processamento: 'processado',
        versao_tiss: normalized.versao_tiss,
        tipo_mensagem: normalized.tipo_mensagem,
        numero_protocolo: normalized.numero_protocolo || queue.numero_protocolo || null,
        numero_demonstrativo: normalized.numero_demonstrativo || queue.numero_demonstrativo || null,
        processado_em: completedAt,
        erro_processamento: null,
        updated_at: completedAt,
        metadata: {
          ...asObject(queue.metadata),
          processador_versao: PROCESSOR_VERSION,
          processamento_concluido_em: completedAt,
          resumo_normalizado: summary,
          aplicacao: application,
        },
      })
      .eq('id', queue.id)
      .eq('tenant_id', queue.tenant_id)
      .eq('status_processamento', 'processando')
      .select('id, status_processamento, tentativas, processado_em, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, metadata')
      .single()
    if (error) throw error
    return data
  } catch (error) {
    const message = await markFailed(admin, queue, error)
    if (error instanceof HttpError) throw error
    throw new HttpError(422, message)
  }
}

async function verifyInternalSyncKey(admin: any, req: Request) {
  const key = String(req.headers.get('x-medsync-sync-key') || '').trim()
  if (!key) return false
  const { data, error } = await admin.rpc('verify_tiss_sync_key', { p_key: key })
  if (error || data !== true) throw new HttpError(403, 'Chave interna de sincronização inválida.')
  return true
}

async function tenantForInternalMessage(admin: any, messageId: string) {
  const { data, error } = await admin
    .from('tiss_mensagens_recebidas')
    .select('tenant_id')
    .eq('id', messageId)
    .maybeSingle()
  if (error) throw error
  if (!data?.tenant_id) throw new HttpError(404, 'Mensagem TISS não encontrada para processamento interno.')
  return String(data.tenant_id)
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    if (!assertAllowedOrigin) return new Response(null, { status: 204, headers: corsHeadersForRequest(req) })
    try {
      assertAllowedOrigin(req)
      return new Response(null, { status: 204, headers: corsHeadersForRequest(req) })
    } catch (error) {
      return errorResponse(error, req)
    }
  }
  if (req.method !== 'POST') return jsonResponse({ success: false, error: 'Método não permitido.' }, 405, req)

  try {
    assertAllowedOrigin(req)
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    if (!supabaseUrl || !serviceRoleKey) throw new HttpError(500, 'Configuração interna do Supabase indisponível.')

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const body = await req.json().catch(() => ({}))
    const messageId = String(body?.mensagem_id || '').trim()
    if (!messageId) throw new HttpError(400, 'mensagem_id é obrigatório.')

    const internal = await verifyInternalSyncKey(admin, req)
    let tenantId = ''
    if (internal) {
      tenantId = await tenantForInternalMessage(admin, messageId)
    } else {
      const { profile } = await requireActiveProfile(req, admin)
      requireRole(profile, ADMIN_ROLES)
      tenantId = profile.tenant_id
    }

    const data = await processMessage(admin, tenantId, messageId)
    return jsonResponse({ success: true, data }, 200, req)
  } catch (error) {
    return errorResponse(error, req)
  }
})
