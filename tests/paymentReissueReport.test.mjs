import test from 'node:test'
import assert from 'node:assert/strict'
import { extrairPagamentosPorDemonstrativo } from '../src/utils/pagamentoPorData.js'

test('Pagamentos por Data soma uma única vez reemissões do mesmo movimento', () => {
  const metadata = {
    demonstrativos_pagamento: [
      {
        numero_demonstrativo: '514516200',
        numero_protocolo: 'PROTO-ORIGINAL',
        numero_lote: 'AMB/479',
        data_pagamento: '2026-07-28',
        data_emissao: '2026-07-29',
        valor_informado: 320,
        valor_liberado: 320,
        valor_glosa: 0,
        valor_tributos: 21.45,
        total_guias: 1
      },
      {
        numero_demonstrativo: '519605108',
        numero_protocolo: 'PROTO-REEMITIDO',
        numero_lote: '479',
        data_pagamento: '2026-07-28',
        data_emissao: '2026-09-16',
        valor_informado: 320,
        valor_liberado: 320,
        valor_glosa: 0,
        valor_tributos: 21.45,
        total_guias: 1
      }
    ]
  }

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.equal(pagamentos.length, 1)
  assert.equal(pagamentos[0].data, '2026-07-28')
  assert.equal(pagamentos[0].valorBruto, 320)
  assert.equal(pagamentos[0].valorTributos, 21.45)
  assert.equal(pagamentos[0].numeroDemonstrativo, '519605108')
})

test('caso real AMB/479: demonstrativo legado sem lote é deduplicado pela reemissão nova', () => {
  const metadata = {
    demonstrativos_pagamento: [
      {
        arquivo: '005711_514516200.xml',
        total_guias: 1,
        valor_glosa: 0,
        data_pagamento: '2026-07-28',
        valor_tributos: 21.45,
        valor_informado: 320,
        data_processamento: '2026-08-02T23:45:17.392Z',
        qtd_contas_original: 1
      },
      {
        arquivo: '005711_514516200.xml',
        total_guias: 1,
        valor_glosa: 0,
        data_pagamento: '2026-07-28',
        valor_tributos: 21.45,
        valor_informado: 320,
        data_processamento: '2026-08-02T23:46:45.724Z',
        qtd_contas_original: 1
      },
      {
        arquivo: '005711_519605108.xml',
        numero_lote: 'AMB/479',
        total_guias: 1,
        valor_glosa: 0,
        data_pagamento: '2026-07-28',
        valor_liberado: 320,
        valor_tributos: 21.45,
        valor_informado: 320,
        numero_protocolo: '340228387595',
        data_processamento: '2026-09-04T12:49:40.897Z',
        qtd_contas_original: 1,
        numero_demonstrativo: '519605108'
      }
    ]
  }

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.equal(pagamentos.length, 1)
  assert.equal(pagamentos[0].numeroDemonstrativo, '519605108')
  assert.equal(pagamentos[0].valorBruto, 320)
  assert.equal(pagamentos[0].valorTributos, 21.45)
})

test('não infere lote quando há conflito real entre demonstrativos', () => {
  const metadata = {
    demonstrativos_pagamento: [
      { arquivo: 'a.xml', numero_lote: 'AMB/479', data_pagamento: '2026-07-28', valor_informado: 320, valor_glosa: 0, valor_tributos: 21.45, total_guias: 1 },
      { arquivo: 'b.xml', numero_lote: 'AMB/480', data_pagamento: '2026-07-28', valor_informado: 320, valor_glosa: 0, valor_tributos: 21.45, total_guias: 1 }
    ]
  }

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.equal(pagamentos.length, 2)
})

test('caso real AMB/459: legado agregado e demonstrativo detalhado contam um único recebimento', () => {
  const metadata = {
    demonstrativos_pagamento: [
      {
        arquivo: '005711_513437652.xml',
        total_guias: 88,
        valor_glosa: 5380,
        data_pagamento: '2026-06-30',
        valor_tributos: 767.14,
        valor_informado: 17780,
        data_processamento: '2026-07-24T12:13:33.160Z',
        qtd_contas_original: 92
      },
      {
        arquivo: '005711_521108397.xml',
        numero_lote: 'AMB/459',
        total_guias: 74,
        valor_glosa: 3560,
        data_emissao: '2026-09-16',
        data_pagamento: '2026-06-30',
        valor_liberado: 12400,
        valor_tributos: 767.14,
        valor_informado: 15960,
        numero_protocolo: '340227610345',
        qtd_contas_original: 92,
        numero_demonstrativo: '521108397',
        guias_movimento: ['A', 'B']
      },
      {
        arquivo: '03-07-2026-975249.xml',
        numero_lote: 'AMB/459',
        data_pagamento: '2026-07-03',
        valor_informado: 560,
        valor_glosa: 0,
        valor_liberado: 560,
        valor_tributos: 34.44,
        qtd_contas_original: 92,
        numero_demonstrativo: '519629828',
        guias_movimento: ['C']
      }
    ]
  }

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.equal(pagamentos.length, 2)

  const pagamentoJunho = pagamentos.find((item) => item.data === '2026-06-30')
  assert.ok(pagamentoJunho)
  assert.equal(pagamentoJunho.numeroDemonstrativo, '521108397')
  assert.equal(pagamentoJunho.valorBruto, 12400)
  assert.equal(pagamentoJunho.valorTributos, 767.14)

  const pagamentoJulho = pagamentos.find((item) => item.data === '2026-07-03')
  assert.ok(pagamentoJulho)
  assert.equal(pagamentoJulho.valorBruto, 560)
})

test('dois demonstrativos modernos iguais no mesmo dia não são fundidos sem evidência de legado', () => {
  const metadata = {
    demonstrativos_pagamento: [
      {
        numero_demonstrativo: 'A100',
        numero_protocolo: 'P1',
        numero_lote: 'AMB/999',
        data_pagamento: '2026-08-10',
        valor_informado: 1000,
        valor_glosa: 0,
        valor_liberado: 1000,
        valor_tributos: 61.5,
        qtd_contas_original: 10,
        guias_movimento: ['G1']
      },
      {
        numero_demonstrativo: 'A101',
        numero_protocolo: 'P2',
        numero_lote: 'AMB/999',
        data_pagamento: '2026-08-10',
        valor_informado: 1000,
        valor_glosa: 0,
        valor_liberado: 1000,
        valor_tributos: 61.5,
        qtd_contas_original: 10,
        guias_movimento: ['G2']
      }
    ]
  }

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.equal(pagamentos.length, 2)
})

test('SulAmérica: relatório consolida as duas parcelas na mesma data e preserva o líquido', () => {
  const comum = { numero_lote: '260810004538', numero_protocolo: '6300000012', data_pagamento: '2026-09-24', tipo_pagamento_tiss: '1', origem: 'webservice_tiss' }
  const pagamentos = extrairPagamentosPorDemonstrativo({ demonstrativos_pagamento: [
    { ...comum, numero_demonstrativo: '262452212101', tiss_mensagem_id: 'msg-1', valor_informado: 66200, valor_liberado: 65800, valor_glosa: 400, valor_tributos: 4046.70 },
    { ...comum, numero_demonstrativo: '262452212105', tiss_mensagem_id: 'msg-2', valor_informado: 11600, valor_liberado: 11600, valor_glosa: 0, valor_tributos: 713.40 }
  ] })
  assert.equal(pagamentos.length, 2)
  assert.equal(pagamentos.reduce((total, p) => total + p.valorBruto, 0), 77400)
  assert.equal(Number(pagamentos.reduce((total, p) => total + p.valorTributos, 0).toFixed(2)), 4760.10)
})
