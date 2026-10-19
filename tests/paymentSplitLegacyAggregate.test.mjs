import test from 'node:test'
import assert from 'node:assert/strict'
import { extrairPagamentosPorDemonstrativo } from '../src/utils/pagamentoPorData.js'

const detalhado = ({ demonstrativo, data, valor, tributos, guias, movimentos }) => ({
  arquivo: `005711_${demonstrativo}.xml`,
  numero_demonstrativo: demonstrativo,
  numero_lote: 'AMB/382',
  numero_protocolo: '340225949711',
  tipo_pagamento_tiss: '1',
  data_emissao: '2026-09-17',
  data_pagamento: data,
  valor_informado: valor,
  valor_liberado: valor,
  valor_glosa: 0,
  valor_tributos: tributos,
  total_guias: guias,
  qtd_contas_original: 19,
  guias_movimento: movimentos
})

test('AMB/382: agregado legado de 11/05 é substituído pela distribuição real em 11, 12 e 13/05', () => {
  const metadata = {
    demonstrativos_pagamento: [
      {
        arquivo: '005711_513437397.xml',
        data_pagamento: '2026-05-11',
        valor_informado: 3640,
        valor_glosa: 0,
        valor_tributos: 223.86,
        total_guias: 19,
        qtd_contas_original: 19,
        data_processamento: '2026-07-24T12:15:33.043Z'
      },
      detalhado({ demonstrativo: '521315222', data: '2026-05-11', valor: 1300, tributos: 79.95, guias: 10, movimentos: ['G1','G2','G3','G4','G5','G6','G7','G8','G9','G10'] }),
      detalhado({ demonstrativo: '521314901', data: '2026-05-12', valor: 1520, tributos: 93.48, guias: 6, movimentos: ['G11','G12','G13','G14','G15','G16'] }),
      detalhado({ demonstrativo: '521314768', data: '2026-05-13', valor: 820, tributos: 50.43, guias: 3, movimentos: ['G17','G18','G19'] })
    ]
  }

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.equal(pagamentos.length, 3)
  assert.deepEqual(pagamentos.map((p) => p.data), ['2026-05-11', '2026-05-12', '2026-05-13'])
  assert.equal(pagamentos.find((p) => p.data === '2026-05-11')?.valorBruto, 1300)
  assert.equal(pagamentos.reduce((soma, p) => soma + p.valorBruto, 0), 3640)
  assert.equal(Number(pagamentos.reduce((soma, p) => soma + p.valorTributos, 0).toFixed(2)), 223.86)
})

test('preserva pagamento legado de outra data que não é representado pelos detalhados', () => {
  const metadata = {
    demonstrativos_pagamento: [
      {
        arquivo: '005711_513437302.xml',
        data_pagamento: '2026-04-28',
        valor_informado: 320,
        valor_glosa: 0,
        valor_tributos: 21.25,
        total_guias: 2,
        qtd_contas_original: 18
      },
      {
        arquivo: '005711_513437397.xml',
        data_pagamento: '2026-05-11',
        valor_informado: 3880,
        valor_glosa: 0,
        valor_tributos: 238.62,
        total_guias: 16,
        qtd_contas_original: 18
      },
      {
        ...detalhado({ demonstrativo: '521315222', data: '2026-05-11', valor: 420, tributos: 25.83, guias: 1, movimentos: ['A'] }),
        numero_lote: 'AMB/381', qtd_contas_original: 18
      },
      {
        ...detalhado({ demonstrativo: '521314901', data: '2026-05-12', valor: 3460, tributos: 212.79, guias: 15, movimentos: Array.from({ length: 15 }, (_, i) => `B${i}`) }),
        numero_lote: 'AMB/381', qtd_contas_original: 18
      }
    ]
  }

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.equal(pagamentos.length, 3)
  assert.ok(pagamentos.some((p) => p.data === '2026-04-28' && p.valorBruto === 320))
  assert.ok(pagamentos.some((p) => p.data === '2026-05-11' && p.valorBruto === 420))
  assert.ok(pagamentos.some((p) => p.data === '2026-05-12' && p.valorBruto === 3460))
})

test('não remove legado se valor, tributos e quantidade de guias não fecharem exatamente', () => {
  const metadata = {
    demonstrativos_pagamento: [
      {
        arquivo: 'legado.xml',
        data_pagamento: '2026-05-11',
        valor_informado: 3640,
        valor_glosa: 0,
        valor_tributos: 223.86,
        total_guias: 19,
        qtd_contas_original: 19
      },
      detalhado({ demonstrativo: 'NOVO1', data: '2026-05-11', valor: 1300, tributos: 79.95, guias: 10, movimentos: ['A'] }),
      detalhado({ demonstrativo: 'NOVO2', data: '2026-05-12', valor: 1520, tributos: 93.48, guias: 6, movimentos: ['B'] })
    ]
  }

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.equal(pagamentos.length, 3)
  assert.ok(pagamentos.some((p) => p.valorBruto === 3640))
})
