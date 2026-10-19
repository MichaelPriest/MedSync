import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularDetalhamentoTributosConciliacao, calcularResumoFinanceiroConciliacao } from '../src/utils/detalhesConciliacaoFinanceiro.js'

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

test('resposta acatada sem evidência de pagamento continua em aberto financeiramente', () => {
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
  assert.equal(resumo.totalRecursosDeferidos, 0)
  assert.equal(resumo.totalRecursosIndeferidos, 70)
  assert.equal(resumo.totalRecursosEmAberto, 130)
  assert.equal(resumo.saldoReceber, 930)
})

test('recurso deferido só nasce de demonstrativo de pagamento de recurso', () => {
  const resumo = calcularResumoFinanceiroConciliacao({
    conciliacao: {
      valor_cobrado: 1000,
      valor_pago: 880,
      valor_glosa: 120,
      valor_glosa_original: 200,
      metadata: {
        demonstrativos_pagamento: [
          {
            numero_demonstrativo: 'P1',
            numero_lote: 'AMB/TESTE',
            data_pagamento: '2026-07-14',
            tipo_pagamento_tiss: '2',
            valor_informado: 80,
            valor_liberado: 80,
            valor_glosa: 0,
            valor_tributos: 0,
            total_guias: 1,
            guias_movimento: ['g1'],
          },
        ],
      },
    },
    recursos: [{
      guia_tiss_id: 'g1',
      valor_solicitado: 200,
      valor_deferido: 120,
      valor_indeferido: 30,
      status: 'parcialmente_deferido',
    }],
  })

  assert.equal(resumo.totalRecursos, 200)
  assert.equal(resumo.totalRecursosDeferidos, 80)
  assert.equal(resumo.totalRecursosIndeferidos, 30)
  assert.equal(resumo.totalRecursosEmAberto, 90)
})


test('AMB/287 detalha R$ 149,76 de tributos por natureza TISS sem usar valores brutos repetidos do XML', () => {
  const conciliacao = {
    valor_tributos: 149.76,
    valor_irrf: 0,
    valor_iss: 0,
    valor_inss: 0,
    valor_pis: 0,
    valor_cofins: 0,
    valor_csll: 0,
    metadata: {
      demonstrativos_pagamento: [
        {
          numero_demonstrativo: '521320831', numero_lote: 'AMB/287', valor_informado: 840, valor_glosa: 0, valor_liberado: 840, valor_tributos: 51.66, guias_movimento: ['1'],
          debitos_creditos: [
            { indicador: 'D', tipo_debito_credito: '01', valor: 80.4 },
            { indicador: 'D', tipo_debito_credito: '04', valor: 34.84 },
            { indicador: 'D', tipo_debito_credito: '05', valor: 160.8 },
            { indicador: 'D', tipo_debito_credito: '06', valor: 53.6 },
          ],
        },
        {
          numero_demonstrativo: '521384037', numero_lote: 'AMB/287', valor_informado: 560, valor_glosa: 0, valor_liberado: 560, valor_tributos: 34.44, guias_movimento: ['2'],
          debitos_creditos: [
            { indicador: 'D', tipo_debito_credito: '01', valor: 37.5 },
            { indicador: 'D', tipo_debito_credito: '04', valor: 16.25 },
            { indicador: 'D', tipo_debito_credito: '05', valor: 75 },
            { indicador: 'D', tipo_debito_credito: '06', valor: 25 },
          ],
        },
        {
          numero_demonstrativo: '521387249', numero_lote: 'AMB/287', valor_informado: 420, valor_glosa: 0, valor_liberado: 420, valor_tributos: 25.83, guias_movimento: ['3'],
          debitos_creditos: [
            { indicador: 'D', tipo_debito_credito: '01', valor: 18.9 },
            { indicador: 'D', tipo_debito_credito: '04', valor: 8.19 },
            { indicador: 'D', tipo_debito_credito: '05', valor: 37.8 },
            { indicador: 'D', tipo_debito_credito: '06', valor: 12.6 },
          ],
        },
        {
          numero_demonstrativo: '521386036', numero_lote: 'AMB/287', valor_informado: 600, valor_glosa: 600, valor_liberado: 0, valor_tributos: 23.88, guias_movimento: ['4'],
          debitos_creditos: [
            { indicador: 'D', tipo_debito_credito: '01', valor: 49.5 },
            { indicador: 'D', tipo_debito_credito: '04', valor: 21.45 },
            { indicador: 'D', tipo_debito_credito: '05', valor: 99 },
            { indicador: 'D', tipo_debito_credito: '06', valor: 33 },
          ],
        },
        {
          numero_demonstrativo: '522224419', numero_lote: 'AMB/287', valor_informado: 300, valor_glosa: 0, valor_liberado: 300, valor_tributos: 13.95, guias_movimento: ['5'],
          debitos_creditos: [
            { indicador: 'D', tipo_debito_credito: '01', valor: 0 },
            { indicador: 'D', tipo_debito_credito: '04', valor: 3.64 },
            { indicador: 'D', tipo_debito_credito: '05', valor: 16.8 },
            { indicador: 'D', tipo_debito_credito: '06', valor: 5.6 },
          ],
        },
      ],
    },
  }

  const detalhe = calcularDetalhamentoTributosConciliacao(conciliacao)
  const porTipo = Object.fromEntries(detalhe.itens.map((item) => [item.natureza, item.valor]))

  assert.equal(detalhe.total, 149.76)
  assert.equal(detalhe.somaDetalhada, 149.76)
  assert.equal(detalhe.naoDetalhado, 0)
  assert.equal(detalhe.fechaComTotal, true)
  assert.equal(detalhe.fonte, 'demonstrativos_tiss_rateados')
  assert.deepEqual(porTipo, {
    irrf: 33.13,
    iss: 0,
    inss: 0,
    pis: 16.3,
    cofins: 75.25,
    csll: 25.08,
  })
})

test('detalhamento persistido é preferido quando fecha com o total de tributos', () => {
  const detalhe = calcularDetalhamentoTributosConciliacao({
    valor_tributos: 61.5,
    valor_irrf: 15,
    valor_iss: 0,
    valor_inss: 0,
    valor_pis: 6.5,
    valor_cofins: 30,
    valor_csll: 10,
  })

  assert.equal(detalhe.fonte, 'colunas_conciliacao')
  assert.equal(detalhe.somaDetalhada, 61.5)
  assert.equal(detalhe.naoDetalhado, 0)
})


test('detalhamento parcial persistido preserva componentes conhecidos e expõe diferença sem inventar tipo', () => {
  const detalhe = calcularDetalhamentoTributosConciliacao({
    valor_tributos: 100,
    valor_irrf: 15,
    valor_pis: 6.5,
    valor_cofins: 0,
    valor_csll: 0,
  })

  const porTipo = Object.fromEntries(detalhe.itens.map((item) => [item.natureza, item.valor]))
  assert.equal(detalhe.fonte, 'colunas_conciliacao_parcial')
  assert.equal(detalhe.somaDetalhada, 21.5)
  assert.equal(detalhe.naoDetalhado, 78.5)
  assert.equal(detalhe.fechaComTotal, true)
  assert.equal(porTipo.irrf, 15)
  assert.equal(porTipo.pis, 6.5)
})
