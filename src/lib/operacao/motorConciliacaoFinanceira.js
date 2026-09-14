const numero = (value) => Number(value || 0)
const centavos = (value) => Math.round((numero(value) + Number.EPSILON) * 100)

const historicoPagamentos = (row) => Array.isArray(row?.metadata?.historico_pagamentos)
  ? row.metadata.historico_pagamentos
  : []

const demonstrativosPagamento = (row) => Array.isArray(row?.metadata?.demonstrativos_pagamento)
  ? row.metadata.demonstrativos_pagamento
  : []

export const temEvidenciaPagamento = (row = {}) => Boolean(
  row.data_pagamento_realizada || historicoPagamentos(row).length || demonstrativosPagamento(row).length
)

export const extrairPagamentoEvidenciado = (row = {}) => {
  const historico = historicoPagamentos(row)
  const valoresHistorico = historico
    .map((item) => numero(item?.valor ?? item?.valor_pago))
    .filter((value) => value > 0)

  if (valoresHistorico.length) {
    return {
      valor: valoresHistorico.reduce((sum, value) => sum + value, 0),
      origem: 'historico_pagamentos',
      evidenciado: true,
    }
  }

  if (row.data_pagamento_realizada && numero(row.valor_pago) > 0) {
    return { valor: numero(row.valor_pago), origem: 'data_pagamento_realizada', evidenciado: true }
  }

  return { valor: 0, origem: null, evidenciado: false }
}

export const calcularCicloFinanceiro = ({ conciliacao = {}, creditoBancario = null } = {}) => {
  const apresentado = numero(conciliacao.valor_cobrado)
  const glosa = numero(conciliacao.valor_glosa)
  const tributos = numero(conciliacao.valor_tributos)
  const liberado = Math.max(0, apresentado - glosa)
  const pagamento = extrairPagamentoEvidenciado(conciliacao)
  const esperadoLiquido = Math.max(0, pagamento.evidenciado ? pagamento.valor - tributos : liberado - tributos)
  const banco = creditoBancario ? numero(creditoBancario.valor) : null

  let status = 'aguardando_pagamento'
  let divergencia = null

  if (pagamento.evidenciado) {
    status = 'pagamento_evidenciado'
    if (banco !== null) {
      divergencia = centavos(banco) - centavos(esperadoLiquido)
      status = Math.abs(divergencia) <= 1 ? 'conciliado_banco' : 'divergencia_bancaria'
    }
  } else if (banco !== null) {
    status = 'credito_sem_pagamento_tiss'
  }

  return {
    status,
    valores: {
      apresentado,
      glosa,
      liberado,
      tributos,
      pago_evidenciado: pagamento.valor,
      esperado_liquido_banco: esperadoLiquido,
      credito_bancario: banco,
      divergencia_bancaria_centavos: divergencia,
    },
    origens: {
      apresentado: 'conciliacoes.valor_cobrado',
      glosa: 'conciliacoes.valor_glosa',
      tributos: 'conciliacoes.valor_tributos',
      pagamento: pagamento.origem,
      banco: creditoBancario ? (creditoBancario.origem || 'extrato_bancario') : null,
    },
    evidencias: {
      pagamento: pagamento.evidenciado,
      credito_bancario: banco !== null,
    },
  }
}

export const avaliarFechamentoFinanceiro = ({ conciliacao = {}, creditoBancario = null, recursos = [] } = {}) => {
  const ciclo = calcularCicloFinanceiro({ conciliacao, creditoBancario })
  const recursoAberto = (Array.isArray(recursos) ? recursos : []).some((item) => ['aberto', 'em_analise'].includes(item?.status))

  return {
    ...ciclo,
    pode_fechar: ciclo.status === 'conciliado_banco' && !recursoAberto,
    bloqueios: [
      !ciclo.evidencias.pagamento ? 'SEM_PAGAMENTO_EVIDENCIADO' : null,
      !ciclo.evidencias.credito_bancario ? 'SEM_CREDITO_BANCARIO' : null,
      ciclo.status === 'divergencia_bancaria' ? 'DIVERGENCIA_BANCARIA' : null,
      recursoAberto ? 'RECURSO_ABERTO' : null,
    ].filter(Boolean),
  }
}
