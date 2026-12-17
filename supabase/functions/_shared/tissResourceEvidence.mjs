// Regras sem efeitos colaterais, compartilhadas pelo portal e Web Service.
// O demonstrativo, e não o XML de recurso anteriormente gerado, identifica a glosa.
const text = value => String(value ?? '').trim()
const cents = value => {
  if (value === null || value === undefined || value === '' || !Number.isFinite(Number(value))) return null
  return Math.round(Number(value) * 100)
}
const unique = values => [...new Set(values.map(text).filter(Boolean))]
const sameGuide = (row, id) => text(row.numero_guia_prestador) === text(id.provider) &&
  text(row.numero_guia_operadora) === text(id.operator)
const realDate = value => /^\d{4}-\d{2}-\d{2}$/.test(text(value)) && text(value) > '1900-01-01'
const sequence = value => /^\d{1,4}$/.test(text(value)) && Number(value) > 0
const err = message => { throw Object.assign(new Error(message), { status: 422 }) }

export function resolveResourceEvidence(payload, protocol, identity, glosa, requestedValue) {
  const metadata = glosa?.metadata || {}
  const groups = Array.isArray(payload?.analises) && payload.analises.length ? payload.analises : [payload]
  const matches = groups.filter(g => text(g?.numero_protocolo) === text(protocol))
    .flatMap(group => (group.guias || []).filter(guide => sameGuide(guide, identity)).map(guide => ({ group, guide })))
  if (matches.length !== 1) err('Guia não localizada de forma única no demonstrativo original. Confira os identificadores e o protocolo.')
  const { group, guide } = matches[0]
  if (group.glosa_divergente || payload.glosa_divergente) err('O demonstrativo contém totais de glosa divergentes.')
  const reasons = unique((guide.motivos_glosa || []).map(reason => reason.codigo_glosa))
  const codigo = text(glosa?.codigo_glosa || metadata.codigo_glosa)
  const seq = text(metadata.sequencial_item)
  const proc = text(metadata.codigo_procedimento)
  const raw = (group.glosas || []).filter(row => sameGuide(row, identity) &&
    text(row.codigo_glosa) === codigo && (!proc || text(row.codigo_procedimento) === proc) &&
    (!seq || seq === '0' || text(row.sequencial_item) === seq))
  if (raw.length !== 1) err('Item/código de glosa não localizado de forma única no demonstrativo original.')
  const item = raw[0]
  const value = cents(requestedValue)
  const ceiling = cents(item.valor_glosa)
  if (value === null || value <= 0 || ceiling === null || value > ceiling) err('Valor recursado excede o valor glosado no demonstrativo.')
  const mode = reasons.length ? 'guia' : 'item'
  if (mode === 'guia' && (!guide.valor_glosa_explicito || !(cents(guide.valor_glosa) > 0))) err('Glosa da guia sem total explícito no demonstrativo.')
  if (mode === 'item' && (!sequence(item.sequencial_item) || !realDate(item.data_realizacao) ||
    !text(item.codigo_tabela) || !text(item.codigo_procedimento))) err('Item sem sequencial, data ou procedimento original válido.')
  if (mode === 'item' && item.quantidade_executada !== null &&
    item.quantidade_executada !== undefined && !(Number(item.quantidade_executada) > 0)) err('Quantidade executada igual a zero no demonstrativo. Confira a operadora antes de recursar por item.')
  return {
    mode, reasons, guideTotal: mode === 'guia' ? cents(guide.valor_glosa) / 100 : null,
    item, sourceKey: JSON.stringify([identity.provider, identity.operator, item.sequencial_item, item.codigo_procedimento, codigo]),
  }
}

export function groupResourceItems(items) {
  const groups = new Map()
  const seen = new Set()
  for (const item of items) {
    const key = JSON.stringify([item.numeroGuiaOrigem, item.numeroGuiaOperadora])
    const current = groups.get(key) || { numeroGuiaOrigem:item.numeroGuiaOrigem, numeroGuiaOperadora:item.numeroGuiaOperadora, senha:item.senha || '', items: [] }
    if (current.senha && item.senha && current.senha !== item.senha) err('Senhas divergentes para a mesma guia.')
    if (!current.senha) current.senha = item.senha || ''
    const itemKey = item.sourceKey || JSON.stringify([key,item.sequencialItem,item.codigoProcedimento,item.codigoGlosa])
    if (seen.has(itemKey)) err('Item de glosa duplicado na seleção.')
    seen.add(itemKey)
    current.items.push(item)
    groups.set(key,current)
  }
  return [...groups.values()].map(group => {
    const modes = unique(group.items.map(i => i.escopoRecurso || 'item'))
    if (modes.length !== 1) err('A mesma guia contém escopos incompatíveis. Revise o demonstrativo original.')
    if (modes[0] !== 'guia') return { ...group, mode:'item', reasons:[] }
    const totals = group.items.map(i => cents(i.valorGlosaGuia))
    const sourceReasons = group.items.map(i => unique(i.codigosGlosaGuia || []).sort().join('|'))
    if (!(totals[0] > 0) || totals.some(total => total !== totals[0]) || !sourceReasons[0] || sourceReasons.some(reason => reason !== sourceReasons[0])) err('Motivo ou total integral da guia divergente.')
    if (group.items.reduce((sum,i)=>sum+cents(i.valorRecursado),0) !== Number(totals[0])) err('Recurso de guia completa exige selecionar o valor integral glosado da guia; não é permitido enviar apenas parte.')
    const justification = unique(group.items.map(i => text(i.justificativa))).join(' | ')
    if (!justification || justification.length > 500) err('Justificativas da guia completa devem totalizar até 500 caracteres. Revise os textos.')
    return { ...group, mode:'guia', reasons:sourceReasons[0].split('|'), justification }
  })
}
