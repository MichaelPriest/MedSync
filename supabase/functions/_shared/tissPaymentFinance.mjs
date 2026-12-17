// Financeiro do retorno TISS. Valores ausentes não significam retenção zero.
const NATUREZAS = { '01': 'valor_irrf', '02': 'valor_iss', '03': 'valor_inss', '04': 'valor_pis', '05': 'valor_cofins', '06': 'valor_csll' }
export const TAX_FIELDS = ['valor_tributos', ...Object.values(NATUREZAS)]
const cents = value => Math.round((Number(value) || 0) * 100)
const round = n => cents(n) / 100
const array = value => Array.isArray(value) ? value : []
const present = value => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
const isDebit = item => ['D', '1', 'DEBITO', 'DÉBITO'].includes(String(item.indicador || '').trim().toUpperCase())
const isCredit = item => ['C', '2', 'CREDITO', 'CRÉDITO'].includes(String(item.indicador || '').trim().toUpperCase())

const allocate = (total, weights) => {
  const amount = Math.max(0, cents(total))
  const sum = weights.reduce((s,w) => s+w,0)
  if (!sum) return amount && weights.length > 1 ? null : weights.map((_,i) => i === 0 ? amount/100 : 0)
  const exact = weights.map(w => amount * w / sum)
  const result = exact.map(Math.floor)
  const remainder = amount - result.reduce((s,n) => s+n,0)
  const order = exact.map((n,i) => ({i, fraction:n-result[i]})).sort((a,b) => b.fraction-a.fraction || a.i-b.i)
  for (let i=0;i<remainder;i++) result[order[i].i]++
  return result.map(n => n/100)
}

export const paymentFinanceFromDetails = (details, gross) => {
  const result = { debitos_creditos: array(details), valor_debitos: 0, valor_creditos: 0 }
  for (const item of result.debitos_creditos) {
    const value = Math.max(0, Number(item.valor) || 0)
    if (isDebit(item)) {
      result.valor_debitos = round(result.valor_debitos+value)
      const key = NATUREZAS[String(item.tipo_debito_credito || item.tipo || '').trim()]
      if (key) result[key] = round((result[key] || 0)+value)
    } else if (isCredit(item)) result.valor_creditos = round(result.valor_creditos+value)
  }
  const fields = Object.values(NATUREZAS).filter(key => present(result[key]))
  if (fields.length) result.valor_tributos = round(fields.reduce((s,key) => s+result[key],0))
  result.valor_liquido = round(Number(gross || 0)-result.valor_debitos+result.valor_creditos)
  return result
}

// Ratear somente dentro da mesma data. O rateio ocorre antes de filtrar
// pela conciliação para evitar atribuir o total do arquivo a cada lote.
export const allocatePaymentFinance = (movements, details) => {
  const allocations = movements.map(() => [])
  const unallocated = []
  for (const line of array(details)) {
    const date = String(line.data || '').slice(0,10)
    const indexes = movements.map((m,i) => ({m,i})).filter(({m}) => !date || String(m.data_pagamento || '').slice(0,10) === date)
    const weights = indexes.map(({m}) => Math.max(0,cents(m.valor_liberado)))
    const values = indexes.length ? allocate(line.valor,weights) : null
    if (!values) { unallocated.push(line); continue }
    indexes.forEach(({i},position) => {
      if (weights[position] > 0 || indexes.length === 1 || cents(line.valor) === 0) allocations[i].push({...line, valor: values[position]})
    })
  }
  return { movements: movements.map((m,i) => ({...m, ...(allocations[i].length ? paymentFinanceFromDetails(allocations[i],m.valor_liberado) : {})})), unallocated }
}

export const paymentTaxValue = (movement, field) => {
  if (present(movement?.[field])) return Number(movement[field])
  const derived = paymentFinanceFromDetails(movement?.debitos_creditos, movement?.valor_liberado)
  return present(derived[field]) ? derived[field] : undefined
}

// Preserva retenções históricas sem detalhamento; reprocessar um pagamento
// já registrado enriquece o histórico sem acrescentar a mesma retenção duas vezes.
export const consolidatePaymentTaxes = (row, previous, merged, additions, replaceProvisional = false) => {
  const update = {}
  for (const field of TAX_FIELDS) {
    const known = merged.map(m => paymentTaxValue(m,field)).filter(present)
    if (!known.length) continue
    const sumKnown = known.reduce((s,n) => s+cents(n),0)
    const added = additions.map(m => paymentTaxValue(m,field)).filter(present).reduce((s,n) => s+cents(n),0)
    const priorKnown = previous.map(m => paymentTaxValue(m,field)).filter(present).reduce((s,n) => s+cents(n),0)
    const oldValue = Math.max(0,cents(row[field]))
    // Quando todo o histórico tem detalhamento financeiro, ele é a fonte
    // consolidada. Se há legado sem evidência, preservar seu saldo.
    const allDetailed = merged.every(m => Array.isArray(m.debitos_creditos) && m.debitos_creditos.length > 0)
    const priorAllDetailed = previous.every(m => Array.isArray(m.debitos_creditos) && m.debitos_creditos.length > 0)
    const priorMatchesRow = priorAllDetailed && previous.length > 0 && oldValue === priorKnown
    update[field] = (replaceProvisional || (allDetailed && priorMatchesRow)
      ? sumKnown
      : Math.max(sumKnown,oldValue + added))/100
  }
  return update
}

// Resolve a repeated production payment only when its XMLs identify disjoint
// guides of the same invoice and the totals close against the billed amount.
export const consolidateProductionEvidence = (row, previous, merged, incoming) => {
  const normalized = value => String(value || '').trim().replace(/^0+(?=\d)/,'')
  const date = value => String(value || '').slice(0,10)
  const scopeProtocol = normalized(row.protocolo)
  const isProduction = m => String(m.tipo_pagamento_tiss || '') === '1' && m.origem === 'webservice_tiss'
  const entries = merged.filter(isProduction)
  if (!entries.length || !incoming.length || !incoming.every(isProduction) || !scopeProtocol) return null
  // Never reinterpret resource payments or a history spanning different dates.
  if (cents(row.valor_recurso) > 0 || cents(row.valor_recurso_deferido) > 0 || cents(row.valor_recurso_indeferido) > 0) return null
  const days = new Set(entries.map(m=>date(m.data_pagamento)))
  if (days.size !== 1 || days.has('')) return null
  const day = [...days][0]
  if (merged.some(m=>!date(m.data_pagamento) || date(m.data_pagamento)!==day || (m.numero_protocolo && normalized(m.numero_protocolo)!==scopeProtocol) || (m.tipo_pagamento_tiss && String(m.tipo_pagamento_tiss)!=='1'))) return null
  const guias = entries.flatMap(m=>array(m.guias_movimento).map(String))
  if (!entries.every(m=>array(m.guias_movimento).length>0 && array(m.guias_movimento).length===Number(m.total_guias)) || new Set(guias).size!==guias.length) return null
  const gross = entries.reduce((s,m)=>s+cents(m.valor_liberado ?? m.valor_pago),0)
  const informed = entries.reduce((s,m)=>s+cents(m.valor_informado),0)
  const glosa = entries.reduce((s,m)=>s+cents(m.valor_glosa),0)
  const billed = cents(row.valor_cobrado)
  if (billed<=0 || informed>billed || gross+glosa!==informed) return null
  const legacy = merged.filter(m=>!isProduction(m))
  const complete = informed===billed
  const hasManualAggregate = previous.some(m=>m.origem==='ajuste_manual' && date(m.data_pagamento)===day && normalized(m.numero_protocolo)===scopeProtocol && cents(m.valor_pago)===cents(row.valor_pago) && cents(m.valor_pago)+cents(row.valor_glosa)===billed)
  const hasSettledLegacyAggregate = legacy.length > 0 && cents(row.valor_pago)>0 && cents(row.valor_pago)+cents(row.valor_glosa)===billed
  if (!complete && !hasManualAggregate && !hasSettledLegacyAggregate) return null
  // With a partially covered manual aggregate do not add its own XML again;
  // authoritative guide detail replaces the aggregate only once it balances.
  return { complete, paid: complete ? gross/100 : Math.max(cents(row.valor_pago),gross)/100,
    productionPaid: complete ? gross/100 : Math.max(cents(row.valor_pago),gross)/100,
    glosa: glosa/100, authoritative: entries, legacy, requiresReview: !complete }
}
