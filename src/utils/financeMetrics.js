const DIA_MS = 24 * 60 * 60 * 1000

const numero = (valor) => {
  const n = Number(valor || 0)
  return Number.isFinite(n) ? n : 0
}

const inicioDia = (valor) => {
  if (!valor) return null
  const data = valor instanceof Date ? new Date(valor) : new Date(`${String(valor).slice(0, 10)}T00:00:00`)
  if (Number.isNaN(data.getTime())) return null
  data.setHours(0, 0, 0, 0)
  return data
}

export const obterDataVencimento = (item = {}) =>
  item.previsao_pagamento ||
  item.data_vencimento_prev ||
  item.data_pagamento ||
  item.metadata?.previsao_pagamento ||
  item.metadata?.data_vencimento_prev ||
  null

export const calcularValorEmAberto = (item = {}) => {
  const faturado = numero(item.valor_cobrado ?? item.valor)
  const pago = numero(item.valor_pago ?? item.valorPago)
  const glosa = numero(item.valor_glosa ?? item.valorGlosado)
  return Math.max(0, faturado - pago - glosa)
}

export const calcularDiasAtraso = (item = {}, hoje = new Date()) => {
  if (calcularValorEmAberto(item) <= 0) return 0
  const vencimento = inicioDia(obterDataVencimento(item))
  const referencia = inicioDia(hoje)
  if (!vencimento || !referencia) return 0
  return Math.max(0, Math.floor((referencia.getTime() - vencimento.getTime()) / DIA_MS))
}

export const classificarPendencia = ({ diasAtraso = 0, valor = 0 } = {}) => {
  if (diasAtraso > 30 || numero(valor) >= 50000) return 'critico'
  if (diasAtraso > 0 || numero(valor) >= 10000) return 'alerta'
  return 'normal'
}

export const agruparPendenciasPorConvenio = (conciliacoes = [], hoje = new Date()) => {
  const grupos = new Map()
  for (const item of conciliacoes || []) {
    const valor = calcularValorEmAberto(item)
    if (valor <= 0) continue
    const convenio = item.convenios?.nome || item.convenio || 'N/A'
    const atual = grupos.get(convenio) || { convenio, valor: 0, quantidade: 0, diasAtraso: 0, vencimentoMaisAntigo: null }
    const diasAtraso = calcularDiasAtraso(item, hoje)
    const vencimento = obterDataVencimento(item)
    atual.valor += valor
    atual.quantidade += 1
    atual.diasAtraso = Math.max(atual.diasAtraso, diasAtraso)
    if (vencimento && (!atual.vencimentoMaisAntigo || String(vencimento) < String(atual.vencimentoMaisAntigo))) atual.vencimentoMaisAntigo = vencimento
    grupos.set(convenio, atual)
  }
  return [...grupos.values()].map((item) => ({ ...item, status: classificarPendencia(item) })).sort((a, b) => b.valor - a.valor)
}

export const calcularPerformanceConvenio = ({ faturamento = 0, recebido = 0, glosa = 0, valorAtrasado = 0 } = {}) => {
  const total = Math.max(0, numero(faturamento))
  if (total <= 0) return 0
  const taxaRecebimento = Math.min(1, Math.max(0, numero(recebido) / total))
  const taxaGlosa = Math.min(1, Math.max(0, numero(glosa) / total))
  const taxaAtraso = Math.min(1, Math.max(0, numero(valorAtrasado) / total))
  const score = (taxaRecebimento * 70) + ((1 - taxaGlosa) * 20) + ((1 - taxaAtraso) * 10)
  return Math.max(0, Math.min(100, Number(score.toFixed(1))))
}

export const calcularScoreFinanceiro = ({ faturado = 0, recebido = 0, glosas = 0, atrasado = 0, recursosAbertos = 0 } = {}) => {
  const total = Math.max(0, numero(faturado))
  if (total <= 0) return 0
  const taxaRecebimento = Math.min(1, numero(recebido) / total)
  const taxaGlosa = Math.min(1, numero(glosas) / total)
  const taxaAtraso = Math.min(1, numero(atrasado) / total)
  const penalidadeRecursos = Math.min(10, numero(recursosAbertos) * 0.5)
  const score = (taxaRecebimento * 70) + ((1 - taxaGlosa) * 20) + ((1 - taxaAtraso) * 10) - penalidadeRecursos
  return Math.max(0, Math.min(100, Number(score.toFixed(1))))
}

export const calcularProjecaoMensal = (valorRealizado = 0, hoje = new Date()) => {
  const data = inicioDia(hoje)
  if (!data) return 0
  const diaAtual = Math.max(1, data.getDate())
  const diasMes = new Date(data.getFullYear(), data.getMonth() + 1, 0).getDate()
  return Number(((numero(valorRealizado) / diaAtual) * diasMes).toFixed(2))
}

export const gerarAlertasFinanceiros = ({ taxaGlosa = 0, pendencias = [], recursos = [] } = {}) => {
  const alertas = []
  if (numero(taxaGlosa) > 10) alertas.push({ tipo: 'warning', mensagem: `Taxa de glosa em ${numero(taxaGlosa).toFixed(1)}% no período.`, sugestao: 'Priorizar análise dos principais motivos de glosa e operadoras com maior impacto.' })
  const vencidas = (pendencias || []).filter((p) => numero(p.diasAtraso) > 30)
  if (vencidas.length) alertas.push({ tipo: 'danger', mensagem: `${vencidas.length} convênio(s) possuem pendências com mais de 30 dias de atraso.`, sugestao: 'Revisar previsão de pagamento e realizar cobrança das pendências vencidas.' })
  const recursoMaisAntigo = [...(recursos || [])].sort((a, b) => numero(b.diasAguardando) - numero(a.diasAguardando))[0]
  if (recursoMaisAntigo && numero(recursoMaisAntigo.diasAguardando) > 15) alertas.push({ tipo: 'info', mensagem: `Há recurso aguardando análise há ${numero(recursoMaisAntigo.diasAguardando)} dias.`, sugestao: 'Verificar o protocolo e o prazo de resposta da operadora.' })
  return alertas
}
