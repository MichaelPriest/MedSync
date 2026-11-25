import assert from 'node:assert/strict'
import test from 'node:test'
import { montarFechamentoMensal } from '../src/lib/operacao/fechamentoMensal.js'

test('fechamento prioriza competência e não confunde previsão com recebimento', () => {
  const [row] = montarFechamentoMensal([
    { data_competencia: '2026-10-01', created_at: '2026-11-05', valor_cobrado: 1000, valor_pago: 800, valor_glosa: 100, data_pagamento: '2026-11-20' },
    { data_competencia: '2026-10-01', valor_cobrado: 500, valor_pago: 400, historico_pagamentos: [{ data: '2026-11-20' }] },
    { data_competencia: '2026-10-01', valor_cobrado: 200, valor_pago: 150, metadata: { historico_pagamentos: [{ data: '2026-11-20' }] } },
  ])
  assert.equal(row.competencia, '2026-10')
  assert.equal(row.valor_pago_documentado, 550)
  assert.equal(row.pagamentos_confirmados, 2)
  assert.equal(row.pendentes_pagamento, 1)
  assert.equal(row.saldo_operacional, 1050)
})
