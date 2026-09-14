const n = (value) => Number(value || 0)

export const temPagamentoExecutivo = (row) => Boolean(
  row?.data_pagamento_realizada || row?.metadata?.historico_pagamentos?.length
)

const recursoAberto = (recurso) => {
  const status = String(recurso?.status || '').toLowerCase()
  return status && !['deferido', 'indeferido', 'finalizado', 'concluido', 'cancelado'].includes(status)
}

export function montarDashboardExecutivo(conciliacoes = []) {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)

  const resumo = {
    conciliacoes: conciliacoes.length,
    valor_apresentado: 0,
    valor_glosa: 0,
    valor_pago_evidenciado: 0,
    saldo_operacional: 0,
    com_pagamento_evidenciado: 0,
    aguardando_pagamento: 0,
    previsao_vencida: 0,
    recursos_abertos: 0,
    valor_recuperado_recursos: 0,
  }

  const porConvenio = new Map()

  conciliacoes.forEach((row) => {
    const apresentado = n(row.valor_cobrado)
    const glosa = n(row.valor_glosa)
    const pago = temPagamentoExecutivo(row) ? n(row.valor_pago) : 0
    const recursos = Array.isArray(row.recursos) ? row.recursos : []
    const recuperado = recursos.reduce((acc, r) => acc + n(r.valor_deferido), 0)
    const abertos = recursos.filter(recursoAberto).length

    resumo.valor_apresentado += apresentado
    resumo.valor_glosa += glosa
    resumo.valor_pago_evidenciado += pago
    resumo.valor_recuperado_recursos += recuperado
    resumo.recursos_abertos += abertos

    if (temPagamentoExecutivo(row)) resumo.com_pagamento_evidenciado += 1
    else resumo.aguardando_pagamento += 1

    if (!temPagamentoExecutivo(row) && row.data_pagamento) {
      const prevista = new Date(`${String(row.data_pagamento).slice(0, 10)}T00:00:00`)
      if (!Number.isNaN(prevista.getTime()) && prevista < hoje) resumo.previsao_vencida += 1
    }

    const nome = row.convenios?.nome || 'Sem convênio'
    const atual = porConvenio.get(nome) || { convenio: nome, conciliacoes: 0, apresentado: 0, glosa: 0, pago_evidenciado: 0 }
    atual.conciliacoes += 1
    atual.apresentado += apresentado
    atual.glosa += glosa
    atual.pago_evidenciado += pago
    porConvenio.set(nome, atual)
  })

  resumo.saldo_operacional = Math.max(0, resumo.valor_apresentado - resumo.valor_glosa - resumo.valor_pago_evidenciado)
  resumo.taxa_glosa = resumo.valor_apresentado > 0 ? (resumo.valor_glosa / resumo.valor_apresentado) * 100 : 0
  resumo.taxa_recebimento_evidenciado = resumo.valor_apresentado > 0 ? (resumo.valor_pago_evidenciado / resumo.valor_apresentado) * 100 : 0

  return {
    resumo,
    convenios: [...porConvenio.values()].sort((a, b) => b.apresentado - a.apresentado),
  }
}
