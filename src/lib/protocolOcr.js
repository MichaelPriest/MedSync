const compact = (value = '') => String(value).replace(/\s+/g, ' ').trim()

const digits = (value = '') => String(value).replace(/\D/g, '')

const looksLikeDate = (value) => /^(?:\d{2}[\/-]\d{2}[\/-]\d{2,4}|\d{4}-\d{2}-\d{2})$/.test(value)
const looksLikeMoney = (value) => /^\d{1,3}(?:\.\d{3})*,\d{2}$/.test(value) || /^\d+\.\d{2}$/.test(value)
const looksLikeCpfCnpj = (value) => [11, 14].includes(digits(value).length)
const looksLikeAns = (value) => digits(value).length === 6

export function extractLoteCandidates(text = '') {
  const source = compact(text).toUpperCase()
  const found = new Set()
  const patterns = [
    /(?:LOTE|N[ÚU]MERO\s+DO\s+LOTE|PR[ÉE]-NOTA)\s*[:#-]?\s*((?:AMB|INT|EXA|PS)\s*\/\s*\d{3,12}|\d{3,12})/gi,
    /\b((?:AMB|INT|EXA|PS)\s*\/\s*\d{3,12})\b/gi,
  ]

  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      if (!match[1]) continue
      found.add(match[1].replace(/\s+/g, ''))
    }
  }

  return [...found]
}

export function scoreProtocolCandidate(value, context = '') {
  const normalized = compact(value)
  const ctx = compact(context).toUpperCase()
  const numeric = digits(normalized)
  if (!numeric || numeric.length < 5 || numeric.length > 20) return -100

  let score = 0
  if (/PROTOCOLO|N[ÚU]MERO\s+DO\s+PROTOCOLO|PROTOCOLO\s+DE\s+RECEBIMENTO|N[º°]\s*PROTOCOLO/.test(ctx)) score += 80
  if (/RECEBIMENTO|TISS/.test(ctx)) score += 15
  if (/LOTE|PR[ÉE]-NOTA/.test(ctx)) score -= 35
  if (/CNPJ|CPF/.test(ctx) || looksLikeCpfCnpj(normalized)) score -= 80
  if (/ANS|REGISTRO\s+ANS/.test(ctx) || looksLikeAns(normalized)) score -= 55
  if (/GUIA|CARTEIRINHA|TELEFONE/.test(ctx)) score -= 35
  if (looksLikeDate(normalized) || looksLikeMoney(normalized)) score -= 80
  if (numeric.length >= 8 && numeric.length <= 15) score += 15

  return score
}

export function extractProtocolCandidates(text = '') {
  const raw = String(text || '')
  const candidates = new Map()
  const explicitPatterns = [
    /(?:N[ÚU]MERO\s+DO\s+PROTOCOLO|PROTOCOLO\s+DE\s+RECEBIMENTO|N[º°]\s*PROTOCOLO|PROTOCOLO|PROT\.?)[\s:#-]*([A-Z0-9./-]{5,24})/gi,
  ]

  for (const pattern of explicitPatterns) {
    for (const match of raw.matchAll(pattern)) {
      const value = compact(match[1]).replace(/[.,;:]$/, '')
      const start = Math.max(0, (match.index || 0) - 45)
      const end = Math.min(raw.length, (match.index || 0) + match[0].length + 45)
      const context = compact(raw.slice(start, end))
      const score = scoreProtocolCandidate(value, context)
      const key = value.toUpperCase()
      const current = candidates.get(key)
      if (!current || score > current.score) candidates.set(key, { value, score, context })
    }
  }

  for (const match of raw.matchAll(/\b\d{8,15}\b/g)) {
    const value = match[0]
    const start = Math.max(0, (match.index || 0) - 45)
    const end = Math.min(raw.length, (match.index || 0) + value.length + 45)
    const context = compact(raw.slice(start, end))
    const score = scoreProtocolCandidate(value, context)
    const key = value.toUpperCase()
    const current = candidates.get(key)
    if (!current || score > current.score) candidates.set(key, { value, score, context })
  }

  return [...candidates.values()]
    .filter((candidate) => candidate.score > 0)
    .sort((a, b) => b.score - a.score)
}

export function selectProtocolCandidate(text = '') {
  const candidates = extractProtocolCandidates(text)
  const best = candidates[0] || null
  if (!best) return { candidate: null, requiresConfirmation: true, candidates }

  const second = candidates[1]
  const ambiguous = Boolean(second && Math.abs(best.score - second.score) < 20)
  const lowConfidence = best.score < 70

  return {
    candidate: best,
    requiresConfirmation: ambiguous || lowConfidence,
    candidates,
  }
}

export function extractOcrDocumentData(text = '') {
  const protocol = selectProtocolCandidate(text)
  return {
    protocolos: protocol.candidates,
    lotes: extractLoteCandidates(text),
    requiresProtocolConfirmation: protocol.requiresConfirmation,
    selectedProtocol: protocol.requiresConfirmation ? null : protocol.candidate,
  }
}
