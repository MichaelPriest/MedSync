const nonnegative = value => Math.max(0, Number(value) || 0)

export function maintenanceBytes(bytes) {
  const n = nonnegative(bytes)
  const [value, unit] = n >= 1e9 ? [n / 1e9, 'GB'] : n >= 1e6 ? [n / 1e6, 'MB'] : n >= 1e3 ? [n / 1e3, 'KB'] : [n, 'B']
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' ' + unit
}

export function maintenanceLevel(bytes, limit = 500000000) {
  const n = nonnegative(bytes)
  const max = nonnegative(limit)
  if (!max) return { percentage: 0, label: 'Limite indisponível', tone: 'neutral' }
  const percentage = n / max * 100
  if (percentage >= 100) return { percentage, label: 'Acima do limite', tone: 'red' }
  if (percentage >= 90) return { percentage, label: 'Crítico', tone: 'red' }
  if (percentage >= 80) return { percentage, label: 'Atenção', tone: 'amber' }
  if (percentage >= 70) return { percentage, label: 'Observação', tone: 'amber' }
  return { percentage, label: 'Dentro da meta', tone: 'green' }
}

export function maintenanceBatchTotals(batches = []) {
  const totals = { complete: 0, queued: 0, copying: 0, moving: 0, blocked: 0, total: 0 }
  for (const batch of batches) {
    if (!Object.hasOwn(totals, batch.state) || batch.state === 'total') continue
    const count = nonnegative(batch.count)
    totals[batch.state] += count
    totals.total += count
  }
  return totals
}
