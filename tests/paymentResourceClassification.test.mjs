import test from 'node:test'
import assert from 'node:assert/strict'
import { extrairPagamentosPorDemonstrativo } from '../src/utils/pagamentoPorData.js'

test('classifica pagamentos de produção e recurso sem contar deferimento como recebimento', () => {
  const pagamentos = extrairPagamentosPorDemonstrativo({
    demonstrativos_pagamento: [
      {
        numero_demonstrativo: 'PROD-1',
        numero_lote: 'AMB/221',
        data_pagamento: '2025-11-04',
        valor_informado: 2080,
        valor_glosa: 0,
        valor_liberado: 2080,
        valor_tributos: 127.71,
        tipo_pagamento_tiss: '1',
        guias_movimento: ['G1']
      },
      {
        numero_demonstrativo: 'REC-1',
        numero_lote: 'AMB/221',
        data_pagamento: '2026-07-01',
        valor_informado: 440,
        valor_glosa: 0,
        valor_liberado: 440,
        valor_tributos: 27.06,
        tipo_pagamento_tiss: '2',
        guias_movimento: ['G2']
      }
    ]
  })

  assert.equal(pagamentos.length, 2)
  assert.equal(pagamentos.find((p) => p.numeroDemonstrativo === 'PROD-1')?.categoriaPagamento, 'producao')
  assert.equal(pagamentos.find((p) => p.numeroDemonstrativo === 'REC-1')?.categoriaPagamento, 'recurso')
  assert.equal(pagamentos.reduce((total, p) => total + p.valorBruto, 0), 2520)
  assert.equal(
    pagamentos.filter((p) => p.categoriaPagamento === 'recurso').reduce((total, p) => total + p.valorBruto, 0),
    440
  )
})
