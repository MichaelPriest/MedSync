import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularResumoFinanceiroConciliacao } from '../src/utils/detalhesConciliacaoFinanceiro.js'

test('AMB/287 fecha com valores evidenciados e recurso decidido', () => {
  const conciliacao = {
    valor_cobrado: 2420,
    valor_pago: 2120,
    valor_pago_sem_recurso: 1820,
    valor_glosa: 300,
    valor_glosa_original: 600,
    valor_glosa_aceito: 0,
    valor_recurso: 600,
    valor_recurso_deferido: 300,
    valor_recurso_indeferido: 300,
    valor_recurso_em_aberto: 0,
    valor_tributos: 149.76,
    data_pagamento_realizada: '2026-07-14',
    metadata: {
      demonstrativos_pagamento: [
        { numero_demonstrativo: '521387249', numero_lote: 'AMB/287', data_pagamento: '2026-02-18', valor_informado: 420, valor_glosa: 0, valor_liberado: 420, valor_tributos: 25.83, total_guias: 3, guias_movimento: ['1'], tipo_pagamento_tiss: '1' },
        { numero_demonstrativo: '521386036', numero_lote: 'AMB/287', data_pagamento: '2026-02-25', valor_informado: 600, valor_glosa: 600, valor_liberado: 0, valor_tributos: 23.88, total_guias: 2, guias_movimento: ['2'], tipo_pagamento_tiss: '1' },
        { numero_demonstrativo: '521384037', numero_lote: 'AMB/287', data_pagamento: '2026-03-04', valor_informado: 560, valor_glosa: 0, valor_liberado: 560, valor_tributos: 34.44, total_guias: 2, guias_movimento: ['3'], tipo_pagamento_tiss: '1' },
        { numero_demonstrativo: '521320831', numero_lote: 'AMB/287', data_pagamento: '2026-03-24', valor_informado: 840, valor_glosa: 0, valor_liberado: 840, valor_tributos: 51.66, total_guias: 3, guias_movimento: ['4'], tipo_pagamento_tiss: '1' },
        { numero_demonstrativo: '522224419', numero_lote: 'AMB/287', data_pagamento: '2026-07-14', valor_informado: 300, valor_glosa: 0, valor_liberado: 300, valor_tributos: 13.95, total_guias: 1, guias_movimento: ['5'], tipo_pagamento_tiss: '2' },
      ],
    },
  }

  const recursos = [
    { guia_tiss_id: 'g1', valor_solicitado: 140, valor_deferido: 140, valor_indeferido: 0, status: 'deferido' },
    { guia_tiss_id: 'g1', valor_solicitado: 160, valor_deferido: 160, valor_indeferido: 0, status: 'deferido' },
    { guia_tiss_id: 'g2', valor_solicitado: 140, valor_deferido: 0, valor_indeferido: 140, status: 'indeferido' },
    { guia_tiss_id: 'g2', valor_solicitado: 160, valor_deferido: 0, valor_indeferido: 160, status: 'indeferido' },
  ]

  const resumo = calcularResumoFinanceiroConciliacao({ conciliacao, recursos })

  assert.equal(resumo.valorCobrado, 2420)
  assert.equal(resumo.valorPago, 2120)
  assert.equal(resumo.glosaOriginal, 600)
  assert.equal(resumo.glosaAtual, 300)
  assert.equal(resumo.totalRecursos, 600)
  assert.equal(resumo.totalRecursosDeferidos, 300)
  assert.equal(resumo.totalRecursosIndeferidos, 300)
  assert.equal(resumo.totalRecursosEmAberto, 0)
  assert.equal(resumo.valorBaseProducao, 1820)
  assert.equal(resumo.valorPotencialReceber, 2120)
  assert.equal(resumo.saldoReceber, 0)
  assert.equal(resumo.perdasDefinitivas, 300)
  assert.deepEqual(resumo.datasPagamentoReal, ['2026-02-18', '2026-03-04', '2026-03-24', '2026-07-14'])
  assert.equal(resumo.historicoPagamentos.reduce((sum, item) => sum + item.valor_pago, 0), 2120)
})

test('tributos reduzem líquido, nunca o saldo bruto a receber', () => {
  const resumo = calcularResumoFinanceiroConciliacao({
    conciliacao: {
      valor_cobrado: 1000,
      valor_pago: 600,
      valor_glosa: 0,
      valor_glosa_original: 0,
      valor_glosa_aceito: 0,
      valor_tributos: 60,
      data_pagamento_realizada: '2026-09-01',
      metadata: { ultimo_ajuste_manual_pagamento: { valor_novo: 600 } },
    },
  })

  assert.equal(resumo.saldoReceber, 400)
  assert.equal(resumo.valorLiquidoRecebido, 540)
})

test('recurso parcial usa valores explícitos deferido e indeferido', () => {
  const resumo = calcularResumoFinanceiroConciliacao({
    conciliacao: { valor_cobrado: 1000, valor_pago: 800, valor_glosa: 200, valor_glosa_original: 200 },
    recursos: [{
      guia_tiss_id: 'g1',
      valor_solicitado: 200,
      valor_deferido: 80,
      valor_indeferido: 70,
      status: 'parcialmente_deferido',
    }],
  })

  assert.equal(resumo.totalRecursos, 200)
  assert.equal(resumo.totalRecursosDeferidos, 80)
  assert.equal(resumo.totalRecursosIndeferidos, 70)
  assert.equal(resumo.totalRecursosEmAberto, 50)
  assert.equal(resumo.saldoReceber, 130)
})
