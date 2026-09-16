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
