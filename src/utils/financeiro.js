export const STATUS_GLOSA_ACEITA = Object.freeze(['aceito', 'aceita', 'deferida'])

export const isStatusGlosaAceita = (status) => STATUS_GLOSA_ACEITA.includes(String(status || '').toLowerCase())

export const arredondarMoeda = (valor) => Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100

export const calcularResultadoRecurso = (valorSolicitado, valorAcatado) => {
  const solicitado = Math.max(0, arredondarMoeda(valorSolicitado))
  const deferido = Math.min(solicitado, Math.max(0, arredondarMoeda(valorAcatado)))
  const indeferido = arredondarMoeda(solicitado - deferido)
  const status = deferido >= solicitado
    ? 'deferido'
    : deferido > 0 ? 'parcialmente_deferido' : 'indeferido'

  return { solicitado, deferido, indeferido, status }
}

export const calcularSaldoRecurso = (recurso) => Math.max(0, arredondarMoeda(
  Number(recurso?.valor_solicitado || 0)
  - Number(recurso?.valor_deferido || 0)
  - Number(recurso?.valor_indeferido || recurso?.metadata?.valor_indeferido || 0)
))
