export const STATUS_GLOSA_ACEITA = Object.freeze(['aceito', 'aceita', 'deferida'])
export const ALIQUOTA_TRIBUTOS_NF = 0.0615

export const arredondarMoeda = (valor) => Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100

export const isStatusGlosaAceita = (status) => STATUS_GLOSA_ACEITA.includes(String(status || '').toLowerCase())

export const calcularTributosNfEstimados = (valorBruto, aliquota = ALIQUOTA_TRIBUTOS_NF) => {
  const base = Math.max(0, Number(valorBruto || 0))
  const taxa = Math.max(0, Number(aliquota || 0))
  return arredondarMoeda(base * taxa)
}

export const calcularLiquidoOperadora = ({ valorLiberadoBruto = 0, tributosOperadora = 0, debitos = 0, creditos = 0 } = {}) => {
  return arredondarMoeda(
    Math.max(0, Number(valorLiberadoBruto || 0))
    - Math.max(0, Number(tributosOperadora || 0))
    - Math.max(0, Number(debitos || 0))
    + Math.max(0, Number(creditos || 0))
  )
}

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
