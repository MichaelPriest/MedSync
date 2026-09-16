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
