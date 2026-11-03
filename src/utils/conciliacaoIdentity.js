const stripAccents = (value) => String(value ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')

const compact = (value) => stripAccents(value)
  .trim()
  .toUpperCase()
  .replace(/[^A-Z0-9]/g, '')

const normalizeNumeric = (value) => {
  const text = String(value ?? '').replace(/\D/g, '')
  if (!text) return ''
  return text.replace(/^0+(?=\d)/, '')
}

export const PRE_NOTA_TYPE_LABELS = Object.freeze({
  PS: 'Pronto Socorro',
  INT: 'Internação',
  AMB: 'Ambulatorial',
  EXA: 'Exames',
  LIMINAR: 'Fechamento Liminar',
})

const TYPE_ALIASES = Object.freeze([
  { type: 'PS', aliases: ['PRONTOSOCORRO', 'PS'] },
  { type: 'INT', aliases: ['INTERNACAO', 'INT'] },
  { type: 'AMB', aliases: ['AMBULATORIAL', 'AMB'] },
  { type: 'EXA', aliases: ['EXAMES', 'EXAME', 'EXA'] },
  { type: 'LIMINAR', aliases: ['FECHAMENTOLIMINAR', 'LIMINAR'] },
].map((entry) => ({
  ...entry,
  aliases: [...entry.aliases].sort((a, b) => b.length - a.length),
})))

export const normalizePreNotaType = (value) => {
  const source = compact(value)
  if (!source) return ''
  for (const entry of TYPE_ALIASES) {
    if (entry.aliases.includes(source)) return entry.type
  }
  return ''
}

export const atendimentoFromPreNotaType = (value) => PRE_NOTA_TYPE_LABELS[normalizePreNotaType(value)] || ''

export const normalizeProtocolIdentity = (value) => {
  const source = compact(value)
  if (!source) return ''
  return /^\d+$/.test(source) ? normalizeNumeric(source) : source
}

export const parseConciliationReference = (value) => {
  const raw = String(value ?? '').trim()
  const source = compact(raw)
  if (!source) return { raw, type: '', reference: '', canonical: '' }

  for (const entry of TYPE_ALIASES) {
    for (const alias of entry.aliases) {
      if (!source.startsWith(alias) || source.length === alias.length) continue
      const remainder = source.slice(alias.length)
      if (!remainder) continue
      const reference = /^\d+$/.test(remainder) ? normalizeNumeric(remainder) : remainder
      return {
        raw,
        type: entry.type,
        reference,
        canonical: `${entry.type}:${reference}`,
      }
    }
  }

  const reference = /^\d+$/.test(source) ? normalizeNumeric(source) : source
  return {
    raw,
    type: '',
    reference,
    canonical: `REF:${reference}`,
  }
}

export const canonicalConciliationLot = (value) => parseConciliationReference(value).canonical

export const buildConciliationLot = (type, reference) => {
  const normalizedType = normalizePreNotaType(type)
  const parsedReference = parseConciliationReference(reference)
  const number = parsedReference.reference || compact(reference)
  if (!number) return ''
  return normalizedType ? `${normalizedType}/${number}` : number
}

export const inferPreNotaTypeFromXml = ({ numeroLote = '', guiaTipos = [] } = {}) => {
  const parsed = parseConciliationReference(numeroLote)
  if (parsed.type) {
    return { type: parsed.type, source: 'lote', confidence: 'explicit' }
  }

  const normalizedGuideTypes = [...new Set((Array.isArray(guiaTipos) ? guiaTipos : [])
    .map((item) => compact(item))
    .filter(Boolean))]

  if (normalizedGuideTypes.length === 1 && normalizedGuideTypes[0] === 'INTERNACAO') {
    return { type: 'INT', source: 'guias', confidence: 'structural' }
  }

  // SP/SADT pode representar PS, AMB ou EXA. Sem uma indicação explícita,
  // não inferimos uma dessas categorias por aproximação.
  return { type: '', source: 'unknown', confidence: 'none' }
}

export const describePreNotaType = (value) => {
  const type = normalizePreNotaType(value)
  return type ? `${type} — ${PRE_NOTA_TYPE_LABELS[type]}` : 'Tipo não identificado'
}
