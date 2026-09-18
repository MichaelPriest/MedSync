import test from 'node:test'
import assert from 'node:assert/strict'

import {
  consolidarDemonstrativosPagamento,
  extrairPagamentosPorDemonstrativo
} from '../src/utils/pagamentoPorData.js'

test('AMB/216: legado com tributo zero é substituído pelo demonstrativo moderno detalhado', () => {
  const legadoZero = {
    arquivo: '005711_513302028.xml',
    data_pagamento: '2025-11-04',
    valor_informado: 320,
    valor_glosa: 0,
    valor_tributos: 0,
    total_guias: 2,
    qtd_contas_original: 2
  }

  const metadata = {
    numero_lote: 'AMB/216',
    demonstrativos_pagamento: [
      legadoZero,
      { ...legadoZero, data_processamento: '2026-07-23T20:03:20Z' },
      { ...legadoZero, data_processamento: '2026-07-23T20:20:05Z' },
      {
        arquivo: '005711_513409266.xml',
        data_pagamento: '2025-11-04',
        valor_informado: 320,
        valor_glosa: 0,
        valor_tributos: 19.65,
        total_guias: 2,
        qtd_contas_original: 2
      },
      {
        arquivo: '005711_521537409.xml',
        numero_demonstrativo: '521537409',
        numero_protocolo: '340221342343',
        numero_lote: 'AMB/216',
        data_pagamento: '2025-11-04',
        data_emissao: '2026-09-18',
        valor_informado: 320,
        valor_liberado: 320,
        valor_glosa: 0,
        valor_tributos: 19.65,
        total_guias: 2,
        qtd_contas_original: 2,
        tipo_pagamento_tiss: '1',
        guias_movimento: ['1610442681', '1610820299']
      }
    ]
  }

  const consolidado = consolidarDemonstrativosPagamento(metadata)
  assert.equal(consolidado.length, 1)
  assert.equal(consolidado[0].numero_demonstrativo, '521537409')
  assert.equal(consolidado[0].valor_tributos, 19.65)

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.equal(pagamentos.length, 1)
  assert.equal(pagamentos[0].valorBruto, 320)
  assert.equal(pagamentos[0].valorTributos, 19.65)
})

test('AMB/218: agregado legado com tributo zero é removido quando detalhes modernos fecham bruto e guias', () => {
  const legadoZero = {
    arquivo: '005711_513302028.xml',
    data_pagamento: '2025-11-04',
    valor_informado: 1060,
    valor_glosa: 0,
    valor_tributos: 0,
    total_guias: 5,
    qtd_contas_original: 5
  }

  const metadata = {
    numero_lote: 'AMB/218',
    demonstrativos_pagamento: [
      legadoZero,
      { ...legadoZero, data_processamento: '2026-07-23T20:03:20Z' },
      { ...legadoZero, data_processamento: '2026-07-23T20:20:05Z' },
      {
        arquivo: '005711_513409266.xml',
        data_pagamento: '2025-11-04',
        valor_informado: 1060,
        valor_glosa: 0,
        valor_tributos: 65.13,
        total_guias: 5,
        qtd_contas_original: 5
      },
      {
        arquivo: '005711_521537409.xml',
        numero_demonstrativo: '521537409',
        numero_protocolo: '340221342662',
        numero_lote: 'AMB/218',
        data_pagamento: '2025-11-04',
        data_emissao: '2026-09-18',
        valor_informado: 640,
        valor_liberado: 640,
        valor_glosa: 0,
        valor_tributos: 39.30,
        total_guias: 4,
        qtd_contas_original: 5,
        tipo_pagamento_tiss: '1',
        guias_movimento: ['1608904126', '1608933214', '1609093646', '1609300519']
      },
      {
        arquivo: '005711_521537577.xml',
        numero_demonstrativo: '521537577',
        numero_protocolo: '340221342662',
        numero_lote: 'AMB/218',
        data_pagamento: '2025-11-11',
        data_emissao: '2026-09-18',
        valor_informado: 420,
        valor_liberado: 420,
        valor_glosa: 0,
        valor_tributos: 25.83,
        total_guias: 1,
        qtd_contas_original: 5,
        tipo_pagamento_tiss: '1',
        guias_movimento: ['1609100124']
      }
    ]
  }

  const consolidado = consolidarDemonstrativosPagamento(metadata)
  assert.equal(consolidado.length, 2)
  assert.deepEqual(
    consolidado.map((d) => d.numero_demonstrativo).sort(),
    ['521537409', '521537577']
  )

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.equal(pagamentos.length, 2)
  assert.equal(Number(pagamentos.reduce((s, p) => s + p.valorBruto, 0).toFixed(2)), 1060)
  assert.equal(Number(pagamentos.reduce((s, p) => s + p.valorTributos, 0).toFixed(2)), 65.13)
  assert.deepEqual(pagamentos.map((p) => p.data), ['2025-11-04', '2025-11-11'])
})
