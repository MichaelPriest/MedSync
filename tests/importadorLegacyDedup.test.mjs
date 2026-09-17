import test from 'node:test'
import assert from 'node:assert/strict'
import { upsertDemonstrativo } from '../src/utils/demonstrativoFinanceiro.js'

test('reemissão atual substitui único legado sem identidade na mesma data', () => {
  const legado = {
    arquivo: '005711_513437444.xml',
    data_pagamento: '2026-05-28',
    total_guias: 19,
    valor_informado: 5280,
    valor_glosa: 0,
    valor_tributos: 344.36,
    data_processamento: '2026-07-24T12:15:12.666Z',
  }

  const atual = {
    arquivo: '005711_521272566.xml',
    numero_demonstrativo: '521272566',
    numero_protocolo: '340226804840',
    numero_lote: 'AMB/415',
    data_pagamento: '2026-05-28',
    data_emissao: '2026-09-17',
    tipo_pagamento_tiss: '1',
    guias_movimento: Array.from({ length: 20 }, (_, index) => `G${index + 1}`),
    total_guias: 20,
    valor_informado: 4160,
    valor_liberado: 4160,
    valor_glosa: 0,
    valor_tributos: 271.31,
    data_processamento: '2026-09-17T12:53:14.236Z',
  }

  const resultado = upsertDemonstrativo([legado], atual)

  assert.equal(resultado.length, 1)
  assert.equal(resultado[0].numero_demonstrativo, '521272566')
  assert.equal(resultado[0].numero_lote, 'AMB/415')
  assert.equal(resultado[0].valor_informado, 4160)
  assert.equal(resultado[0].valor_tributos, 271.31)
  assert.equal(resultado[0].qtd_importacoes, 2)
  assert.equal(resultado[0].historico_versoes.length, 1)
  assert.equal(resultado[0].historico_versoes[0].arquivo, '005711_513437444.xml')
})

test('não adivinha quando existem dois legados sem identidade na mesma data', () => {
  const legados = [
    { arquivo: 'antigo-a.xml', data_pagamento: '2026-05-28', valor_informado: 100 },
    { arquivo: 'antigo-b.xml', data_pagamento: '2026-05-28', valor_informado: 200 },
  ]
  const atual = {
    arquivo: 'novo.xml',
    numero_demonstrativo: 'NOVO',
    numero_protocolo: 'PROTO',
    numero_lote: 'AMB/999',
    data_pagamento: '2026-05-28',
    data_emissao: '2026-09-17',
    tipo_pagamento_tiss: '1',
    valor_informado: 300,
    valor_liberado: 300,
  }

  const resultado = upsertDemonstrativo(legados, atual)
  assert.equal(resultado.length, 3)
})
