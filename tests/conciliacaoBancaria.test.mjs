import assert from 'node:assert/strict'
import { sugerirVinculosBancarios, validarVinculoBancario } from '../src/lib/operacao/conciliacaoBancaria.js'

const conciliacoes = [
  {
    id: 'c1', numero_lote: 'AMB/143', protocolo: '20442909', valor_cobrado: 1000,
    valor_pago: 900, valor_glosa: 50, valor_tributos: 50,
    data_pagamento_realizada: '2026-09-10', convenios: { nome: 'PORTO SEGURO' }
  },
  {
    id: 'c2', numero_lote: 'AMB/144', protocolo: '20442939', valor_cobrado: 900,
    valor_pago: 900, valor_glosa: 0, valor_tributos: 0,
    data_pagamento_realizada: '2026-08-01', convenios: { nome: 'OUTRA OPERADORA' }
  }
]

const [resultado] = sugerirVinculosBancarios({
  movimentos: [{ id: 'm1', data: '2026-09-10', valor: 900, descricao: 'CRED PORTO SEGURO 20442909' }],
  conciliacoes
})

assert.equal(resultado.status, 'sugestao_forte')
assert.equal(resultado.melhor_sugestao.conciliacao_id, 'c1')
assert.equal(resultado.melhor_sugestao.criterios.valor_exato, true)

const [semMatch] = sugerirVinculosBancarios({ movimentos: [{ data: '2026-09-10', valor: 777.77 }], conciliacoes })
assert.equal(semMatch.status, 'sem_correspondencia')
assert.equal(semMatch.melhor_sugestao, null)

const [ambigua] = sugerirVinculosBancarios({
  movimentos: [{ data: '2026-09-10', valor: 900, descricao: 'credito operadora' }],
  conciliacoes: [
    { ...conciliacoes[0], id: 'a', protocolo: '', numero_lote: '', convenios: { nome: 'OPERADORA' } },
    { ...conciliacoes[0], id: 'b', protocolo: '', numero_lote: '', convenios: { nome: 'OPERADORA' } },
  ]
})
assert.equal(ambigua.status, 'revisao_manual')
assert.equal(ambigua.melhor_sugestao, null)

assert.deepEqual(validarVinculoBancario({ movimento: { valor: 10 }, conciliacao: { id: 'c1' } }), { valido: true })
assert.equal(validarVinculoBancario({ movimento: { valor: 0 }, conciliacao: { id: 'c1' } }).valido, false)

console.log('conciliacaoBancaria tests passed')
