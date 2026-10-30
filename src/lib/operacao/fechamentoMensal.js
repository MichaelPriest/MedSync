import { temEvidenciaPagamento, valorPagoEvidenciado } from '../../utils/conciliacaoPageModel.js'

const numero = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}
const moeda = (value) => Math.round((Number(value) + Number.EPSILON) * 100) / 100

// A coluna da tabela public.conciliacoes é data_competencia (date).
// Compatibilidade de importações legadas: MM/AAAA, DD/MM/AAAA e ISO.
const mesDaCompetencia = (row) => {
  const raw = row?.data_competencia || row?.competencia || row?.data_atendimento || row?.created_at
  if (!raw) return 'sem_competencia'
  const text = String(raw).trim()
  const br = text.match(/^(\d{2})\/(\d{4})$/)
  if (br && Number(br[1]) >= 1 && Number(br[1]) <= 12) return `${br[2]}-${br[1]}`
  const dateBr = text.match(/^\d{2}\/(\d{2})\/(\d{4})$/)
  if (dateBr && Number(dateBr[1]) >= 1 && Number(dateBr[1]) <= 12) return `${dateBr[2]}-${dateBr[1]}`
  const iso = text.match(/^(\d{4})-(\d{2})/)
  if (iso && Number(iso[2]) >= 1 && Number(iso[2]) <= 12) return `${iso[1]}-${iso[2]}`
  return 'sem_competencia'
}

// Seguir o mesmo modelo financeiro da página Conciliações:
// data_pagamento é apenas previsão; data_pagamento_realizada,
// historico_pagamentos ou metadados de demonstrativo são evidências.
export const temPagamentoEfetivo = (row) => temEvidenciaPagamento(row)

export const montarFechamentoMensal = (conciliacoes = []) => {
  const grupos = new Map()
  const ids = new Set()
  for (const row of conciliacoes) {
    if (!row || (row.id && ids.has(row.id))) continue
    if (row.id) ids.add(row.id)
    const competencia = mesDaCompetencia(row)
    const atual = grupos.get(competencia) || {
      competencia,
      conciliacoes: 0,
      valor_apresentado: 0,
      valor_glosa: 0,
      valor_pago_documentado: 0,
      pagamentos_confirmados: 0,
      pendentes_pagamento: 0,
    }
    atual.conciliacoes += 1
    atual.valor_apresentado += numero(row.valor_cobrado)
    atual.valor_glosa += numero(row.valor_glosa)

    if (temPagamentoEfetivo(row)) {
      // Na Conciliação, o acumulado pode vir dos demonstrativos e histórico.
      // Não somar valor_pago outra vez ao valor do histórico.
      atual.valor_pago_documentado += valorPagoEvidenciado(row)
      atual.pagamentos_confirmados += 1
    } else {
      atual.pendentes_pagamento += 1
    }
    grupos.set(competencia, atual)
  }

  return [...grupos.values()]
    .map((item) => ({
      ...item,
      valor_apresentado: moeda(item.valor_apresentado),
      valor_glosa: moeda(item.valor_glosa),
      valor_pago_documentado: moeda(item.valor_pago_documentado),
      // Saldo operacional é uma visão de acompanhamento, não uma baixa
      // financeira nem a confirmação de um saldo glosado a receber.
      saldo_operacional: moeda(Math.max(0, item.valor_apresentado - item.valor_glosa - item.valor_pago_documentado)),
    }))
    .sort((a, b) => String(b.competencia).localeCompare(String(a.competencia)))
}
