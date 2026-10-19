import { normalizeTissReturnXml, TISS_RETURN_TYPES } from './tiss-return.ts'

const trim = (value: unknown) => String(value ?? '').trim()
const asNumber = (value: unknown) => Number.isFinite(Number(value)) ? Number(value) : 0
const asArray = (value: unknown): any[] => Array.isArray(value) ? value : []

const normalizeIdentifier = (value: unknown) => {
  const text = trim(value).toUpperCase()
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

const compactLot = (value: unknown) => trim(value)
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
  const text = trim(value)
  if (!text) return null
  const candidate = /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : text.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(candidate) ? candidate : null
}

const firstDayOfMonth = (value: unknown) => {
  const date = validDate(value)
  return date ? `${date.slice(0, 7)}-01` : null
}

const providerKey = (value: unknown) => {
  const text = trim(value)
  const digits = text.replace(/\D/g, '')
  return digits ? (digits.replace(/^0+/, '') || digits) : text.toUpperCase()
}

const protocolsFromConciliation = (row: Record<string, any>) => {
  const metadata = row?.metadata && typeof row.metadata === 'object' ? row.metadata : {}
  const metadataProtocols = asArray(metadata.protocolos).map((item) => (
    typeof item === 'object' ? item?.numero : item
  ))
  return [
    row.protocolo,
    metadata.protocolo,
    metadata.numero_protocolo,
    metadata?.xml_processado?.numero_protocolo,
    ...metadataProtocols,
  ].map(normalizeIdentifier).filter(Boolean)
}

const lotIdentitiesFromConciliation = (row: Record<string, any>) => {
  const metadata = row?.metadata && typeof row.metadata === 'object' ? row.metadata : {}
  return [
    row.numero_lote,
    metadata.numero_lote,
    metadata.lote,
    metadata.pre_nota,
    metadata.preNota,
    metadata?.xml_processado?.numero_lote,
  ].map(parseLotIdentity).filter((item) => item.reference)
}

const lotMatchesConciliation = (row: Record<string, any>, incomingLot: unknown) => {
  const incoming = parseLotIdentity(incomingLot)
  if (!incoming.reference) return false
  return lotIdentitiesFromConciliation(row).some((candidate) => (
    candidate.reference === incoming.reference && (!incoming.type || candidate.type === incoming.type)
  ))
}

type AutoConciliationSeed = {
  protocol: string
  lot: string
  sourceDate: string | null
  processingDate: string | null
  chargedValue: number
  type: string
  demonstrativeNumber: string | null
  version: string | null
}

type ResolvedUnit = {
  unidadeId: string
  criterio: 'unidade_informada' | 'codigo_prestador' | 'unica_unidade_convenio'
}

export const extractAutoConciliationSeeds = (xml: string, expectedType = ''): AutoConciliationSeed[] => {
  const normalized = normalizeTissReturnXml(xml, expectedType ? { type: expectedType } : {})
  const payload = normalized?.payload || {}
  const allowed = new Set([
    TISS_RETURN_TYPES.ANALISE_CONTA,
    TISS_RETURN_TYPES.PAGAMENTO,
    TISS_RETURN_TYPES.PAGAMENTO_ODONTOLOGICO,
  ])
  if (!allowed.has(normalized.tipo_mensagem)) return []

  const common = {
    type: normalized.tipo_mensagem,
    demonstrativeNumber: trim(normalized.numero_demonstrativo) || null,
    version: trim(normalized.versao_tiss) || null,
  }

  if (normalized.tipo_mensagem === TISS_RETURN_TYPES.ANALISE_CONTA) {
    const groups = asArray(payload.analises)
    const rawSeeds = groups.length ? groups : [{
      numero_protocolo: normalized.numero_protocolo || payload.numero_protocolo,
      numero_lote: payload.numero_lote,
      totais: payload.totais,
    }]
    const unique = new Map<string, AutoConciliationSeed>()
    for (const group of rawSeeds) {
      const protocol = trim(group?.numero_protocolo || normalized.numero_protocolo || payload.numero_protocolo)
      const lot = trim(group?.numero_lote || payload.numero_lote)
      if (!protocol && !lot) continue
      const key = `${normalizeIdentifier(protocol)}|${normalizeLot(lot)}`
      if (!key || key === '|') continue
      unique.set(key, {
        ...common,
        protocol,
        lot,
        sourceDate: validDate(payload.data_emissao),
        processingDate: validDate(payload.data_emissao),
        chargedValue: Math.max(0, asNumber(group?.totais?.valor_informado || payload?.totais?.valor_informado)),
      })
    }
    return [...unique.values()]
  }

  const movements = asArray(payload.movimentos)
  const rawSeeds = movements.length ? movements : [{
    numero_protocolo: normalized.numero_protocolo || payload.numero_protocolo,
    numero_lote: payload.numero_lote,
    data_pagamento: payload.data_pagamento,
    valor_informado: payload?.totais?.valor_informado,
  }]

  const unique = new Map<string, AutoConciliationSeed>()
  for (const movement of rawSeeds) {
    const protocol = trim(movement?.numero_protocolo || normalized.numero_protocolo || payload.numero_protocolo)
    const lot = trim(movement?.numero_lote || payload.numero_lote)
    if (!protocol && !lot) continue
    const key = `${normalizeIdentifier(protocol)}|${normalizeLot(lot)}`
    if (!key || key === '|') continue
    unique.set(key, {
      ...common,
      protocol,
      lot,
      sourceDate: validDate(payload.data_emissao || movement?.data_pagamento || payload.data_pagamento),
      processingDate: validDate(payload.data_emissao),
      chargedValue: Math.max(0, asNumber(movement?.valor_informado || payload?.totais?.valor_informado)),
    })
  }
  return [...unique.values()]
}

async function resolveUnit(admin: any, tenantId: string, convenioId: string, providerCode: string, unidadeId = ''): Promise<ResolvedUnit> {
  const { data, error } = await admin
    .from('convenios_unidades')
    .select('unidade_id, codigo_prestador')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
  if (error) throw error

  const rows = data || []
  const explicitUnit = trim(unidadeId)
  if (explicitUnit) {
    const linked = rows.some((row: any) => trim(row.unidade_id) === explicitUnit)
    if (!linked) throw new Error('AUTO_CONCILIACAO_REVISAO: unidade informada não está vinculada ao convênio.')
    return { unidadeId: explicitUnit, criterio: 'unidade_informada' }
  }

  const requested = providerKey(providerCode)
  if (requested) {
    const exactUnits = [...new Set(rows
      .filter((row: any) => providerKey(row.codigo_prestador) === requested)
      .map((row: any) => trim(row.unidade_id))
      .filter(Boolean))]
    if (exactUnits.length === 1) return { unidadeId: exactUnits[0], criterio: 'codigo_prestador' }
    if (exactUnits.length > 1) {
      throw new Error('AUTO_CONCILIACAO_REVISAO: código de prestador está associado a mais de uma unidade.')
    }
  }

  const allUnits = [...new Set(rows.map((row: any) => trim(row.unidade_id)).filter(Boolean))]
  if (allUnits.length === 1) return { unidadeId: allUnits[0], criterio: 'unica_unidade_convenio' }
  if (!allUnits.length) throw new Error('AUTO_CONCILIACAO_REVISAO: convênio não possui unidade vinculada para criação automática.')
  throw new Error('AUTO_CONCILIACAO_REVISAO: não foi possível determinar uma unidade única para o lote retornado.')
}

async function findExistingConciliation(admin: any, tenantId: string, convenioId: string, seed: AutoConciliationSeed, unidadeId = '') {
  let query = admin
    .from('conciliacoes')
    .select('id, unidade_id, numero_lote, protocolo, metadata')
    .eq('tenant_id', tenantId)
    .eq('convenio_id', convenioId)
  if (trim(unidadeId)) query = query.eq('unidade_id', trim(unidadeId))
  const { data, error } = await query.limit(2000)
  if (error) throw error

  const normalizedProtocol = normalizeIdentifier(seed.protocol)
  const incomingLot = parseLotIdentity(seed.lot)
  const rows = data || []
  const protocolMatches = normalizedProtocol
    ? rows.filter((row: any) => protocolsFromConciliation(row).includes(normalizedProtocol))
    : rows
  const lotMatches = incomingLot.reference
    ? rows.filter((row: any) => lotMatchesConciliation(row, seed.lot))
    : rows
  const matches = rows.filter((row: any) => (
    (!normalizedProtocol || protocolsFromConciliation(row).includes(normalizedProtocol)) &&
    (!incomingLot.reference || lotMatchesConciliation(row, seed.lot))
  ))

  if (matches.length === 1) return matches[0]
  if (matches.length > 1) {
    throw new Error(`AUTO_CONCILIACAO_REVISAO: ${matches.length} conciliações já correspondem ao protocolo/lote retornado.`)
  }
  if (normalizedProtocol && incomingLot.reference && (protocolMatches.length || lotMatches.length)) {
    throw new Error('AUTO_CONCILIACAO_REVISAO: protocolo e lote do retorno apontam para conciliações diferentes; vínculo automático bloqueado.')
  }
  return null
}

export async function ensureAutoConciliationsFromXml({
  admin,
  tenantId,
  convenioId,
  unidadeId = '',
  providerCode = '',
  expectedType = '',
  xml,
}: {
  admin: any
  tenantId: string
  convenioId: string
  unidadeId?: string
  providerCode?: string
  expectedType?: string
  xml: string
}) {
  const seeds = extractAutoConciliationSeeds(xml, expectedType)
  if (!seeds.length) {
    return {
      conciliacoes: [],
      criadas: 0,
      existentes: 0,
      revisao: expectedType
        ? [{ protocolo: null, lote: null, motivo: 'Retorno TISS sem protocolo/lote financeiro reconhecível para o tipo solicitado.' }]
        : [],
    }
  }

  const results: any[] = []
  const review: any[] = []
  let resolvedUnit: ResolvedUnit | null = null
  let unitResolutionError: Error | null = null

  const unitForNewConciliation = async () => {
    if (resolvedUnit) return resolvedUnit
    if (unitResolutionError) throw unitResolutionError
    try {
      resolvedUnit = await resolveUnit(admin, tenantId, convenioId, providerCode, unidadeId)
      return resolvedUnit
    } catch (error) {
      unitResolutionError = error instanceof Error ? error : new Error('Falha ao determinar unidade da conciliação automática.')
      throw unitResolutionError
    }
  }

  for (const seed of seeds) {
    try {
      const existing = await findExistingConciliation(admin, tenantId, convenioId, seed, unidadeId)
      if (existing) {
        results.push({ id: existing.id, criada: false, protocolo: seed.protocol || null, lote: seed.lot || null })
        continue
      }

      const competence = firstDayOfMonth(seed.sourceDate)
      if (!competence) {
        review.push({ protocolo: seed.protocol || null, lote: seed.lot || null, motivo: 'Retorno sem data segura para inferir competência.' })
        continue
      }

      const unit = await unitForNewConciliation()
      const metadata = {
        origem_criacao: 'webservice_tiss',
        criacao_automatica: true,
        competencia_inferida: true,
        competencia_origem: seed.sourceDate,
        criterio_unidade: unit.criterio,
        numero_demonstrativo_tiss: seed.demonstrativeNumber,
        tipo_retorno_tiss: seed.type,
        versao_tiss: seed.version,
        protocolo_webservice: seed.protocol || null,
        lote_webservice: seed.lot || null,
      }

      const { data, error } = await admin
        .from('conciliacoes')
        .insert({
          tenant_id: tenantId,
          unidade_id: unit.unidadeId,
          convenio_id: convenioId,
          numero_lote: seed.lot || null,
          protocolo: seed.protocol || null,
          data_competencia: competence,
          data_processamento: seed.processingDate,
          valor_cobrado: seed.chargedValue,
          valor_pago: 0,
          valor_glosa: 0,
          valor_recurso: 0,
          status: 'pendente',
          codigo_prestador_operadora: trim(providerCode) || null,
          observacoes: 'Conciliação criada automaticamente a partir de retorno TISS do webservice da operadora.',
          metadata,
        })
        .select('id')
        .single()
      if (error) throw error
      results.push({ id: data.id, criada: true, protocolo: seed.protocol || null, lote: seed.lot || null })
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Falha desconhecida na criação automática.'
      review.push({ protocolo: seed.protocol || null, lote: seed.lot || null, motivo: message })
    }
  }

  return {
    conciliacoes: results,
    criadas: results.filter((item) => item.criada).length,
    existentes: results.filter((item) => !item.criada).length,
    revisao: review,
  }
}
