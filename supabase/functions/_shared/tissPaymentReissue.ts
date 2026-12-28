// Older payment entries may have the document ID but no guide index.
// Rebuild that index from the verified XML only on a potential reissue.
type Row = Record<string, any>
type Scope = (item: Row) => string
type Source = (item: Row) => Promise<Row[]>
const list = (v: unknown): Row[] => Array.isArray(v) ? v : []
const text = (v: unknown) => String(v ?? '').trim()
const cents = (v: unknown) => Math.round(Number(v) * 100)
const review = (): never => {
  throw new Error('Possível reemissão de pagamento TISS. Confira o demonstrativo anterior e as guias antes de aplicar o retorno.')
}

const evidence = (movement: Row) => {
  const rows = list(movement.guias)
  const ids = new Set<string>()
  const lines = []
  let total = 0
  for (const row of rows) {
    const provider = text(row.numero_guia_prestador)
    const payer = text(row.numero_guia_operadora)
    const id = payer || provider
    const paid = cents(row.valor_liberado)
    if (!id || !Number.isSafeInteger(paid) || paid < 0 || ids.has(id)) review()
    ids.add(id)
    total += paid
    lines.push(JSON.stringify([payer, provider, paid]))
  }
  if (!ids.size || total !== cents(movement.valor_liberado)) review()
  return { ids, lines: JSON.stringify(lines.sort()) }
}

export async function verifyPaymentReissues(
  previous: Row[], incoming: Row[], movements: Row[], scope: Scope, loadSource: Source,
) {
  const result = previous.slice()
  const replaced = new Map<string, Row>()
  for (const [i, original] of previous.entries()) {
    if (!original?.numero_demonstrativo || (!original.tiss_mensagem_id && original.origem !== 'webservice_tiss')) continue
    for (const [j, next] of incoming.entries()) {
      if (!next.numero_demonstrativo || text(original.numero_demonstrativo) === text(next.numero_demonstrativo)
        || scope(original) !== scope(next)) continue
      if (!next.numero_protocolo || !next.numero_lote || !next.data_pagamento || !next.tipo_pagamento_tiss) review()
      const current = evidence(movements[j])
      const indexed = new Set<string>(list(original.guias_movimento).map(text).filter(Boolean))
      if (indexed.size && ![...indexed].some(id => current.ids.has(id))) continue
      if (!original.tiss_mensagem_id) review()
      const sources = await loadSource(original).catch(() => review())
      const matches = sources.filter(item => scope(item) === scope(original))
      if (matches.length !== 1) review()
      const prior = evidence(matches[0])
      if (indexed.size && (indexed.size !== prior.ids.size || [...indexed].some(id => !prior.ids.has(id)))) review()
      // Disjoint payments of equal amount must survive. Partial overlaps and
      // reallocations across guides need review before making any financial write.
      const overlaps = [...prior.ids].some(id => current.ids.has(id))
      if (overlaps && prior.lines !== current.lines) review()
      if (!indexed.size) result[i] = { ...original, guias_movimento: [...prior.ids].sort(), total_guias: prior.ids.size }
      if (overlaps) {
        const key = JSON.stringify([original.tiss_mensagem_id, next.tiss_mensagem_id, scope(next)])
        replaced.set(key, {
          mensagem_anterior: original.tiss_mensagem_id, mensagem_mantida: next.tiss_mensagem_id,
          demonstrativo_substituido: original.numero_demonstrativo, demonstrativo_mantido: next.numero_demonstrativo,
          data_pagamento: next.data_pagamento, protocolo: next.numero_protocolo, quantidade_guias: current.ids.size,
          motivo: 'reemissao_mesmas_guias_protocolo_lote_data_tipo_e_valores_xml',
        })
      }
    }
  }
  return { previous: result, reissues: [...replaced.values()] }
}
