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


test('demonstrativos detalhados prevalecem sobre histórico agregado legado', () => {
  const conciliacao = {
    valor_pago: 2120,
    data_pagamento_realizada: '2026-07-14',
    historico_pagamentos: [
      { arquivo: 'legado.xml', data_pagamento: '2026-02-18, 2026-02-25', valor_pago: 1770.29 },
      { numero_demonstrativo: 'D1', data_pagamento: '2026-02-18', valor_pago: 420 },
      { numero_demonstrativo: 'D2', data_pagamento: '2026-03-04', valor_pago: 560 },
      { numero_demonstrativo: 'D3', data_pagamento: '2026-03-24', valor_pago: 840 },
      { numero_demonstrativo: 'D4', data_pagamento: '2026-07-14', valor_pago: 300 },
    ],
    metadata: {
      demonstrativos_pagamento: [
        { numero_demonstrativo: 'D1', numero_lote: 'AMB/287', data_pagamento: '2026-02-18', valor_informado: 420, valor_glosa: 0, valor_liberado: 420, total_guias: 3, guias_movimento: ['1'], tipo_pagamento_tiss: '1' },
        { numero_demonstrativo: 'GLOSA', numero_lote: 'AMB/287', data_pagamento: '2026-02-25', valor_informado: 600, valor_glosa: 600, valor_liberado: 0, total_guias: 2, guias_movimento: ['2'], tipo_pagamento_tiss: '1' },
        { numero_demonstrativo: 'D2', numero_lote: 'AMB/287', data_pagamento: '2026-03-04', valor_informado: 560, valor_glosa: 0, valor_liberado: 560, total_guias: 2, guias_movimento: ['3'], tipo_pagamento_tiss: '1' },
        { numero_demonstrativo: 'D3', numero_lote: 'AMB/287', data_pagamento: '2026-03-24', valor_informado: 840, valor_glosa: 0, valor_liberado: 840, total_guias: 3, guias_movimento: ['4'], tipo_pagamento_tiss: '1' },
        { numero_demonstrativo: 'D4', numero_lote: 'AMB/287', data_pagamento: '2026-07-14', valor_informado: 300, valor_glosa: 0, valor_liberado: 300, total_guias: 1, guias_movimento: ['5'], tipo_pagamento_tiss: '2' },
      ],
    },
  }

  assert.equal(valorPagoEvidenciado(conciliacao), 2120)
  assert.deepEqual(datasPagamentoEvidenciadas(conciliacao), ['2026-02-18', '2026-03-04', '2026-03-24', '2026-07-14'])
  assert.deepEqual(eventosPagamentoEvidenciado(conciliacao).map((item) => item.valor), [420, 560, 840, 300])
})


test('ajuste manual de pagamento substitui o total em vez de somar aos demonstrativos', () => {
  const conciliacao = {
    valor_pago: 500,
    data_pagamento_realizada: '2026-09-20',
    historico_pagamentos: [
      { origem: 'ajuste_manual', data_pagamento: '2026-09-20', valor_pago: 500 },
      { arquivo: 'legado.xml', data_pagamento: '2026-09-01', valor_pago: 999 },
    ],
    metadata: {
      ultimo_ajuste_manual_pagamento: { origem: 'editor_conciliacao', valor_novo: 500 },
      demonstrativos_pagamento: [
        { numero_demonstrativo: 'D1', numero_lote: '10', data_pagamento: '2026-09-01', valor_informado: 400, valor_glosa: 0, valor_liberado: 400, total_guias: 1, guias_movimento: ['1'] },
      ],
    },
  }

  assert.equal(valorPagoEvidenciado(conciliacao), 500)
  assert.deepEqual(datasPagamentoEvidenciadas(conciliacao), ['2026-09-01', '2026-09-20'])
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
