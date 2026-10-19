import test from 'node:test'
import assert from 'node:assert/strict'

import { somarDemonstrativosUnicos } from '../src/utils/demonstrativoFinanceiro.js'
import { extrairPagamentosPorDemonstrativo } from '../src/utils/pagamentoPorData.js'

test('AMB/246: agregado legado de 22/12 fica fora do consolidado, mas permanece auditável', () => {
  const metadata = {
    numero_lote: 'AMB/246',
    demonstrativos_pagamento: [
      {
        arquivo: '005711_521536285.xml',
        numero_demonstrativo: '521536285',
        numero_protocolo: '340222155183',
        numero_lote: 'AMB/246',
        data_pagamento: '2025-12-02',
        valor_informado: 2220,
        valor_liberado: 2220,
        valor_glosa: 0,
        valor_tributos: 136.62,
        total_guias: 14,
        tipo_pagamento_tiss: '1',
        guias_movimento: Array.from({ length: 14 }, (_, i) => `g02-${i}`)
      },
      {
        arquivo: '005711_513409432.xml',
        data_pagamento: '2025-12-22',
        valor_informado: 1240,
        valor_glosa: 420,
        valor_tributos: 17.96,
        total_guias: 6,
        normalizacao_financeira: {
          tipo: 'agregado_legado_substituido',
          ignorar_no_consolidado: true,
          motivo: 'substituido_por_movimentos_detalhados'
        }
      },
      {
        arquivo: '005711_521529221.xml',
        numero_demonstrativo: '521529221',
        numero_protocolo: '340222155183',
        numero_lote: 'AMB/246',
        data_pagamento: '2025-12-23',
        valor_informado: 560,
        valor_liberado: 560,
        valor_glosa: 0,
        valor_tributos: 42.78,
        total_guias: 2,
        tipo_pagamento_tiss: '1',
        guias_movimento: ['g23-1', 'g23-2']
      },
      {
        arquivo: '005711_521529177.xml',
        numero_demonstrativo: '521529177',
        numero_protocolo: '340222155183',
        numero_lote: 'AMB/246',
        data_pagamento: '2025-12-24',
        valor_informado: 260,
        valor_liberado: 260,
        valor_glosa: 0,
        valor_tributos: 12.09,
        total_guias: 1,
        tipo_pagamento_tiss: '1',
        guias_movimento: ['g24-1']
      }
    ]
  }

  const pagamentos = extrairPagamentosPorDemonstrativo(metadata)
  assert.deepEqual(
    pagamentos.map((p) => p.data),
    ['2025-12-02', '2025-12-23', '2025-12-24']
  )
  assert.equal(pagamentos.some((p) => p.data === '2025-12-22'), false)

  const totais = somarDemonstrativosUnicos(metadata.demonstrativos_pagamento)
  assert.equal(totais.valorApresentado, 3040)
  assert.equal(totais.valorGlosa, 0)
  assert.equal(totais.tributosOperadora, 191.49)
  assert.equal(totais.valorLiberado, 3040)
})

test('normalização auditada permanece estável após reimportação do mesmo legado', () => {
  const lista = [
    {
      arquivo: '005711_513409432.xml',
      data_pagamento: '2025-12-22',
      valor_informado: 1240,
      valor_glosa: 420,
      valor_tributos: 17.96,
      total_guias: 6,
      normalizacao_financeira: {
        tipo: 'agregado_legado_substituido',
        ignorar_no_consolidado: true
      }
    }
  ]

  const totais = somarDemonstrativosUnicos(lista)
  assert.deepEqual(totais, {
    valorApresentado: 0,
    valorGlosa: 0,
    tributosOperadora: 0,
    valorLiberado: 0
  })
})
