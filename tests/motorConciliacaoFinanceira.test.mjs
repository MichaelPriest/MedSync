import assert from 'node:assert/strict'
import { calcularCicloFinanceiro, avaliarFechamentoFinanceiro, extrairPagamentoEvidenciado } from '../src/lib/operacao/motorConciliacaoFinanceira.js'

const base = {
  valor_cobrado: 1000,
  valor_glosa: 100,
  valor_tributos: 50,
  valor_pago: 900,
  data_pagamento: '2026-09-20',
  metadata: {},
}

assert.deepEqual(extrairPagamentoEvidenciado(base), { valor: 0, origem: null, evidenciado: false })

const comPagamento = {
  ...base,
  data_pagamento_realizada: '2026-09-14',
}
const ciclo = calcularCicloFinanceiro({ conciliacao: comPagamento, creditoBancario: { valor: 850, origem: 'OFX' } })
assert.equal(ciclo.status, 'conciliado_banco')
assert.equal(ciclo.valores.pago_evidenciado, 900)
assert.equal(ciclo.valores.esperado_liquido_banco, 850)
assert.equal(ciclo.origens.pagamento, 'data_pagamento_realizada')
assert.equal(ciclo.origens.banco, 'OFX')

const semTiss = calcularCicloFinanceiro({ conciliacao: base, creditoBancario: { valor: 850, origem: 'CNAB240' } })
assert.equal(semTiss.status, 'credito_sem_pagamento_tiss')
assert.equal(semTiss.evidencias.pagamento, false)

const divergente = calcularCicloFinanceiro({ conciliacao: comPagamento, creditoBancario: { valor: 840 } })
assert.equal(divergente.status, 'divergencia_bancaria')

const fechamento = avaliarFechamentoFinanceiro({ conciliacao: comPagamento, creditoBancario: { valor: 850 }, recursos: [] })
assert.equal(fechamento.pode_fechar, true)

const bloqueado = avaliarFechamentoFinanceiro({ conciliacao: comPagamento, creditoBancario: { valor: 850 }, recursos: [{ status: 'em_analise' }] })
assert.equal(bloqueado.pode_fechar, false)
assert.ok(bloqueado.bloqueios.includes('RECURSO_ABERTO'))

console.log('motorConciliacaoFinanceira tests passed')
