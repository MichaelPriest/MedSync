import test from 'node:test'
import assert from 'node:assert/strict'
import {
  extrairPagamentosPorDemonstrativo,
  reconciliarCategoriasPagamento,
} from '../src/utils/pagamentoPorData.js'

const metadataAmb250 = {
  demonstrativos_pagamento: [
    {
      numero_demonstrativo: '519600814',
      arquivo: '005711_519600814.xml',
      numero_lote: 'AMB/250',
      numero_protocolo: '340222164259',
      data_pagamento: '2026-07-24',
      data_processamento: '2026-09-04T12:43:08.161Z',
      valor_informado: 260,
      valor_liberado: 2780,
      valor_glosa: 0,
      valor_tributos: 12.09,
      total_guias: 1,
      qtd_contas_original: 15,
    },
    {
      numero_demonstrativo: '519605616',
      arquivo: '005711_519605616.xml',
      numero_lote: 'AMB/250',
      numero_protocolo: '340222164259',
      data_pagamento: '2026-07-14',
      data_processamento: '2026-09-04T12:57:31.057Z',
      valor_informado: 260,
      valor_liberado: 2780,
      valor_glosa: 0,
      valor_tributos: 12.09,
      total_guias: 1,
      qtd_contas_original: 15,
    },
    {
      numero_demonstrativo: '519624997',
      arquivo: '005711_519624997.xml',
      numero_lote: 'AMB/250',
      numero_protocolo: '740016322696',
      data_pagamento: '2026-07-10',
      data_processamento: '2026-09-04T16:39:33.300Z',
      tipo_pagamento_tiss: '2',
      valor_informado: 300,
      valor_liberado: 300,
      valor_glosa: 0,
      valor_tributos: 18.45,
      total_guias: 1,
      qtd_contas_original: 15,
    },
    {
      numero_demonstrativo: '521529221',
      arquivo: '005711_521529221.xml',
      numero_lote: 'AMB/250',
      numero_protocolo: '340222164259',
      data_pagamento: '2025-12-23',
      data_emissao: '2026-09-18',
      tipo_pagamento_tiss: '1',
      valor_informado: 820,
      valor_liberado: 0,
      valor_glosa: 820,
      valor_tributos: 0,
      total_guias: 3,
      qtd_contas_original: 15,
      guias_movimento: ['1614399995', '1616604229', '1617365470'],
    },
    {
      numero_demonstrativo: '521536285',
      arquivo: '005711_521536285.xml',
      numero_lote: 'AMB/250',
      numero_protocolo: '340222164259',
      data_pagamento: '2025-12-02',
      data_emissao: '2026-09-18',
      tipo_pagamento_tiss: '1',
      valor_informado: 1840,
      valor_liberado: 1840,
      valor_glosa: 0,
      valor_tributos: 113.24,
      total_guias: 11,
      qtd_contas_original: 15,
      guias_movimento: Array.from({ length: 11 }, (_, index) => `P${index + 1}`),
    },
    {
      numero_demonstrativo: '521537013',
      arquivo: '005711_521537013.xml',
      numero_lote: 'AMB/250',
      numero_protocolo: '340222164259',
      data_pagamento: '2025-12-01',
      data_emissao: '2026-09-18',
      tipo_pagamento_tiss: '1',
      valor_informado: 120,
      valor_liberado: 0,
      valor_glosa: 120,
      valor_tributos: 0,
      total_guias: 1,
      qtd_contas_original: 15,
      guias_movimento: ['1616588502'],
    },
    {
      numero_demonstrativo: '522224419',
      arquivo: '005711_522224419.xml',
      numero_lote: 'AMB/250',
      numero_protocolo: '740016322696',
      data_pagamento: '2026-07-14',
      data_emissao: '2026-09-23',
      data_processamento: '2026-09-23T21:23:34.064Z',
      tipo_pagamento_tiss: '2',
      valor_informado: 260,
      valor_liberado: 260,
      valor_glosa: 0,
      valor_tributos: 12.09,
      total_guias: 1,
      qtd_contas_original: 15,
      guias_movimento: ['1616604229'],
    },
  ],
}

test('AMB/250: reimportação moderna substitui demonstrativo legado da mesma data/valor', () => {
  const pagamentos = extrairPagamentosPorDemonstrativo(metadataAmb250)

  assert.equal(pagamentos.some((item) => item.numeroDemonstrativo === '519605616'), false)
  assert.equal(pagamentos.some((item) => item.numeroDemonstrativo === '522224419'), true)
  assert.deepEqual(
    pagamentos.map((item) => [item.data, item.valorBruto]),
    [
      ['2025-12-02', 1840],
      ['2026-07-10', 300],
      ['2026-07-14', 260],
      ['2026-07-24', 260],
    ]
  )
  assert.equal(pagamentos.reduce((sum, item) => sum + item.valorBruto, 0), 2660)
})

test('AMB/250: pagamento legado sem tipo é reconciliado como recurso até fechar R$ 820 deferidos', () => {
  const pagamentos = reconciliarCategoriasPagamento(
    extrairPagamentosPorDemonstrativo(metadataAmb250),
    820
  )

  const producao = pagamentos
    .filter((item) => item.categoriaPagamento === 'producao')
    .reduce((sum, item) => sum + item.valorBruto, 0)
  const recurso = pagamentos
    .filter((item) => item.categoriaPagamento === 'recurso')
    .reduce((sum, item) => sum + item.valorBruto, 0)

  assert.equal(producao, 1840)
  assert.equal(recurso, 820)
  assert.equal(producao + recurso, 2660)

  const legado24Julho = pagamentos.find((item) => item.numeroDemonstrativo === '519600814')
  assert.equal(legado24Julho?.categoriaPagamento, 'recurso')
  assert.equal(legado24Julho?.categoriaPagamentoInferida, true)
  assert.equal(legado24Julho?.motivoCategoriaPagamento, 'reconciliado_com_recurso_deferido')
})

test('não funde dois pagamentos modernos legítimos mesmo com mesma data e valor', () => {
  const pagamentos = extrairPagamentosPorDemonstrativo({
    demonstrativos_pagamento: [
      {
        numero_demonstrativo: 'NOVO-A',
        numero_lote: 'AMB/999',
        numero_protocolo: 'PA',
        data_pagamento: '2026-07-14',
        data_emissao: '2026-09-20',
        tipo_pagamento_tiss: '2',
        valor_informado: 260,
        valor_liberado: 260,
        valor_glosa: 0,
        valor_tributos: 12.09,
        total_guias: 1,
        qtd_contas_original: 2,
        guias_movimento: ['GA'],
      },
      {
        numero_demonstrativo: 'NOVO-B',
        numero_lote: 'AMB/999',
        numero_protocolo: 'PB',
        data_pagamento: '2026-07-14',
        data_emissao: '2026-09-21',
        tipo_pagamento_tiss: '2',
        valor_informado: 260,
        valor_liberado: 260,
        valor_glosa: 0,
        valor_tributos: 12.09,
        total_guias: 1,
        qtd_contas_original: 2,
        guias_movimento: ['GB'],
      },
    ],
  })

  assert.equal(pagamentos.length, 2)
  assert.equal(pagamentos.reduce((sum, item) => sum + item.valorBruto, 0), 520)
})

test('sem fechamento exato com recurso deferido, pagamento sem tipo permanece produção por segurança', () => {
  const pagamentos = reconciliarCategoriasPagamento([
    { data: '2026-07-24', valorBruto: 260, categoriaPagamento: 'indefinido' },
  ], 300)

  assert.equal(pagamentos[0].categoriaPagamento, 'producao')
  assert.equal(pagamentos[0].motivoCategoriaPagamento, 'fallback_producao_sem_tipo_tiss')
})
