import test from 'node:test'
import assert from 'node:assert/strict'
import { agruparPendenciasPorConvenio, calcularDiasAtraso, calcularPerformanceConvenio, calcularProjecaoMensal, calcularScoreFinanceiro, calcularValorEmAberto, gerarAlertasFinanceiros } from '../src/utils/financeMetrics.js'

test('calcula valor em aberto descontando pagamento e glosa', () => {
  assert.equal(calcularValorEmAberto({ valor_cobrado: 1000, valor_pago: 600, valor_glosa: 100 }), 300)
})

test('calcula atraso real pela previsão de pagamento', () => {
  assert.equal(calcularDiasAtraso({ valor_cobrado: 100, previsao_pagamento: '2026-08-01' }, new Date('2026-09-04T12:00:00')), 34)
})

test('agrupa pendências por convênio usando maior atraso', () => {
  const rows = agruparPendenciasPorConvenio([
    { valor_cobrado: 1000, valor_pago: 0, previsao_pagamento: '2026-08-01', convenios: { nome: 'A' } },
    { valor_cobrado: 500, valor_pago: 100, previsao_pagamento: '2026-08-20', convenios: { nome: 'A' } }
  ], new Date('2026-09-04T12:00:00'))
  assert.equal(rows.length, 1)
  assert.equal(rows[0].valor, 1400)
  assert.equal(rows[0].diasAtraso, 34)
  assert.equal(rows[0].status, 'critico')
})

test('performance do convênio é determinística', () => {
  assert.equal(calcularPerformanceConvenio({ faturamento: 100000, recebido: 90000, glosa: 5000, valorAtrasado: 10000 }), 91)
})

test('score financeiro reage a glosa, atraso e recursos', () => {
  const bom = calcularScoreFinanceiro({ faturado: 100000, recebido: 95000, glosas: 1000, atrasado: 2000, recursosAbertos: 1 })
  const ruim = calcularScoreFinanceiro({ faturado: 100000, recebido: 50000, glosas: 15000, atrasado: 30000, recursosAbertos: 10 })
  assert.ok(bom > ruim)
})

test('projeta mês pela execução até a data atual', () => {
  assert.equal(calcularProjecaoMensal(40000, new Date('2026-09-04T10:00:00')), 300000)
})

test('gera alertas somente a partir de condições reais', () => {
  const alertas = gerarAlertasFinanceiros({ taxaGlosa: 12, pendencias: [{ diasAtraso: 40 }], recursos: [{ diasAguardando: 22 }] })
  assert.equal(alertas.length, 3)
})
