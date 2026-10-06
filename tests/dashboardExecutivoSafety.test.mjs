import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { montarDashboardExecutivo } from '../src/lib/operacao/dashboardExecutivo.js'

const lib = fs.readFileSync('src/lib/operacao/dashboardExecutivo.js', 'utf8')
const page = fs.readFileSync('src/pages/app/DashboardExecutivo.jsx', 'utf8')

test('dashboard executivo exige evidência real para pagamento', () => {
  assert.match(lib, /data_pagamento_realizada/)
  assert.match(lib, /historico_pagamentos/)
  assert.match(lib, /const pago = temPagamentoExecutivo\(row\) \? n\(row\.valor_pago\) : 0/)
})

test('data_pagamento é apenas previsão vencida, não evidência', () => {
  assert.match(lib, /!temPagamentoExecutivo\(row\) && row\.data_pagamento/)
  assert.doesNotMatch(lib, /data_pagamento\s*\|\|\s*row\.data_pagamento_realizada/)
})

test('dashboard executivo é somente leitura', () => {
  assert.doesNotMatch(page, /\.insert\s*\(/)
  assert.doesNotMatch(page, /\.update\s*\(/)
  assert.doesNotMatch(page, /\.upsert\s*\(/)
  assert.match(page, /somente leitura/i)
})

test('dashboard executivo pagina toda a base e oferece filtros executivos', () => {
  assert.match(page, /buscarTodasPaginas/)
  assert.doesNotMatch(page, /\.limit\(5000\)/)
  assert.match(page, /Últimos 30 dias/)
  assert.match(page, /Últimos 90 dias/)
  assert.match(page, /Últimos 12 meses/)
  assert.match(page, /Todos os convênios/)
  assert.match(page, /Todas as unidades/)
})

test('dashboard executivo inclui tendências, aging e prioridades', () => {
  assert.match(page, /Evolução financeira/)
  assert.match(page, /Concentração por convênio/)
  assert.match(page, /Aging das previsões vencidas/)
  assert.match(page, /Prioridades executivas/)
  assert.match(page, /ResponsiveContainer/)
  assert.match(page, /DataTable/)
})

test('motor executivo calcula KPIs sem contabilizar valor_pago sem evidência', () => {
  const painel = montarDashboardExecutivo([
    {
      id: 'a',
      numero_lote: 'A',
      valor_cobrado: 1000,
      valor_glosa: 100,
      valor_pago: 900,
      valor_tributos: 40,
      data_pagamento: '2026-09-01',
      data_competencia: '2026-09-01',
      convenios: { nome: 'Convênio A' },
      unidades: { nome: 'Unidade 1' },
      metadata: {},
      recursos: [],
    },
    {
      id: 'b',
      numero_lote: 'B',
      valor_cobrado: 2000,
      valor_glosa: 0,
      valor_pago: 2000,
      valor_tributos: 80,
      data_pagamento: '2026-10-30',
      data_pagamento_realizada: '2026-10-05',
      data_competencia: '2026-10-01',
      convenios: { nome: 'Convênio B' },
      unidades: { nome: 'Unidade 2' },
      metadata: {},
      recursos: [{ status: 'deferido', valor_solicitado: 200, valor_deferido: 150, valor_indeferido: 50 }],
    },
  ], { hoje: '2026-10-06T00:00:00' })

  assert.equal(painel.resumo.valor_apresentado, 3000)
  assert.equal(painel.resumo.valor_pago_evidenciado, 2000)
  assert.equal(painel.resumo.valor_glosa, 100)
  assert.equal(painel.resumo.saldo_operacional, 900)
  assert.equal(painel.resumo.previsao_vencida, 1)
  assert.equal(painel.resumo.valor_previsao_vencida, 900)
  assert.equal(painel.resumo.valor_tributos, 120)
  assert.equal(painel.resumo.valor_recuperado_recursos, 150)
  assert.equal(painel.convenios.length, 2)
  assert.equal(painel.unidades.length, 2)
  assert.equal(painel.tendenciaMensal.length, 2)
  assert.equal(painel.criticas[0].id, 'a')
})

test('aging executivo separa atraso por faixa e usa saldo operacional', () => {
  const painel = montarDashboardExecutivo([
    { id: '1', valor_cobrado: 100, valor_glosa: 10, valor_pago: 0, data_pagamento: '2026-09-20', metadata: {} },
    { id: '2', valor_cobrado: 200, valor_glosa: 0, valor_pago: 0, data_pagamento: '2026-08-01', metadata: {} },
    { id: '3', valor_cobrado: 300, valor_glosa: 0, valor_pago: 0, data_pagamento: '2026-05-01', metadata: {} },
  ], { hoje: '2026-10-06T00:00:00' })

  assert.equal(painel.aging.find((item) => item.id === 'ate_30').valor, 90)
  assert.equal(painel.aging.find((item) => item.id === '61_90').valor, 200)
  assert.equal(painel.aging.find((item) => item.id === 'mais_90').valor, 300)
})
