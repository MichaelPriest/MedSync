import test from 'node:test'
import assert from 'node:assert/strict'
import {
  atendeFiltroDiasAberto,
  datasPagamentoEvidenciadas,
  eventosPagamentoEvidenciado,
  grupoKanbanConciliacao,
  normalizarFiltroSalvo,
  temEvidenciaPagamento,
  valorPagoEvidenciado,
} from '../src/utils/conciliacaoPageModel.js'

test('valor_pago isolado não marca conciliação como paga', () => {
  const conciliacao = { valor_pago: 1500, data_pagamento: '2026-09-20' }
  assert.equal(temEvidenciaPagamento(conciliacao), false)
  assert.equal(valorPagoEvidenciado(conciliacao), 0)
})

test('histórico em metadata materializa múltiplos pagamentos evidenciados', () => {
  const conciliacao = {
    valor_pago: 1000,
    metadata: {
      historico_pagamentos: [
        { numero_demonstrativo: 'D1', data_pagamento: '2026-09-01', valor_pago: 400 },
        { numero_demonstrativo: 'D2', data_pagamento: '2026-09-10', valor_pago: 600 },
      ],
    },
  }
  assert.equal(temEvidenciaPagamento(conciliacao), true)
  assert.deepEqual(datasPagamentoEvidenciadas(conciliacao), ['2026-09-01', '2026-09-10'])
  assert.equal(valorPagoEvidenciado(conciliacao), 1000)
  assert.equal(eventosPagamentoEvidenciado(conciliacao).length, 2)
})

test('previsão não aparece como evento de pagamento real', () => {
  assert.deepEqual(eventosPagamentoEvidenciado({ data_pagamento: '2026-09-20', valor_pago: 500 }), [])
})

test('kanban não perde status de atenção', () => {
  assert.equal(grupoKanbanConciliacao({ status: 'com_glosa' }), 'atencao')
  assert.equal(grupoKanbanConciliacao({ status: 'parcial' }), 'atencao')
  assert.equal(grupoKanbanConciliacao({ status: 'processada', valor_glosa: 50 }), 'atencao')
  assert.equal(grupoKanbanConciliacao({ status: 'desconhecido' }), 'outros')
})

test('filtro de dias em aberto respeita as faixas', () => {
  const agora = new Date(2026, 8, 13)
  assert.equal(atendeFiltroDiasAberto({ data_processamento: '2026-09-01' }, '0-30', agora), true)
  assert.equal(atendeFiltroDiasAberto({ data_processamento: '2026-07-20' }, '30-60', agora), true)
  assert.equal(atendeFiltroDiasAberto({ data_processamento: '2026-06-20' }, '60-90', agora), true)
  assert.equal(atendeFiltroDiasAberto({ data_processamento: '2026-05-01' }, '90+', agora), true)
})

test('filtro salvo legado e formato plano preservam filtros avançados', () => {
  const legado = normalizarFiltroSalvo({ filters: { searchTerm: 'abc', filters: { valorMin: '100', diasAberto: '30-60' } } })
  assert.equal(legado.searchTerm, 'abc')
  assert.deepEqual(legado.avancados, { valorMin: '100', diasAberto: '30-60' })

  const plano = normalizarFiltroSalvo({ filters: { statusFilter: 'pagas', valorMax: '5000', tributosAcima: '10' } })
  assert.equal(plano.statusFilter, 'pagas')
  assert.deepEqual(plano.avancados, { valorMax: '5000', tributosAcima: '10' })
})
