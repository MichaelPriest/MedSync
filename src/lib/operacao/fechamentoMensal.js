const numero = (value) => Number(value || 0)

const mesDaCompetencia = (row) => {
  const raw = row?.data_competencia || row?.competencia || row?.data_atendimento || row?.created_at
  if (!raw) return 'sem_competencia'
  const text = String(raw)
  const br = text.match(/^(\d{2})\/(\d{4})$/)
  if (br) return `${br[2]}-${br[1]}`
  const iso = text.match(/^(\d{4})-(\d{2})/)
  if (iso) return `${iso[1]}-${iso[2]}`
  return text
}

export const temPagamentoEfetivo = (row) => Boolean(
  row?.data_pagamento_realizada || (Array.isArray(row?.historico_pagamentos) && row.historico_pagamentos.length) || (Array.isArray(row?.metadata?.historico_pagamentos) && row.metadata.historico_pagamentos.length)
)

export const montarFechamentoMensal = (conciliacoes = []) => {
  const grupos = new Map()

  conciliacoes.forEach((row) => {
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

    // valor_pago só entra no agregado quando há evidência explícita de pagamento real.
    if (temPagamentoEfetivo(row)) {
      atual.valor_pago_documentado += numero(row.valor_pago)
      atual.pagamentos_confirmados += 1
    } else {
      atual.pendentes_pagamento += 1
    }

    grupos.set(competencia, atual)
  })

  return [...grupos.values()]
    .map((item) => ({
      ...item,
      saldo_operacional: Math.max(0, item.valor_apresentado - item.valor_glosa - item.valor_pago_documentado),
    }))
    .sort((a, b) => String(b.competencia).localeCompare(String(a.competencia)))
}
