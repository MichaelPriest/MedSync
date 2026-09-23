import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularGlosaOriginal, consolidarRecursos, consolidarRecursosComFallback } from '../src/utils/recursoConsolidacao.js'

test('consolida recurso detalhado sem duplicar metadata', () => {
  const recursos = [
    { valor_solicitado: 500, valor_deferido: 300, valor_indeferido: 200, status: 'parcialmente_deferido', guia_tiss_id: 'g1' },
    { valor_solicitado: 200, valor_deferido: 0, valor_indeferido: 0, status: 'aberto', guia_tiss_id: 'g2' },
  ]
  assert.deepEqual(consolidarRecursos(recursos), {
    solicitado: 700, deferido: 300, indeferido: 200, emAberto: 200, qtdGuias: 2,
  })
})

test('quando existem recursos do banco, ignora protocolo legado no metadata', () => {
  const total = consolidarRecursosComFallback({
    recursos: [{ valor_solicitado: 1120, valor_deferido: 1120, status: 'deferido' }],
    conciliacao: { valor_recurso: 1120, valor_recurso_deferido: 1120 },
    metadata: { protocolos: [{ tipo: 'recurso', numero: '123', valor_glosa: 1120 }] },
  })
  assert.equal(total.solicitado, 1120)
  assert.equal(total.deferido, 1120)
  assert.equal(total.emAberto, 0)
})

test('fallback limita consolidados inflados ao valor efetivamente recursado', () => {
  const total = consolidarRecursosComFallback({
    recursos: [],
    conciliacao: { valor_recurso: 1120, valor_recurso_deferido: 1420, valor_recurso_indeferido: 300 },
  })
  assert.deepEqual(total, { solicitado: 1120, deferido: 1120, indeferido: 0, emAberto: 0, qtdGuias: 0 })
})

test('glosa original considera glosa aceita mais valor recursado', () => {
  assert.equal(calcularGlosaOriginal({
    conciliacao: { valor_glosa: 1120, valor_glosa_original: 1120, valor_glosa_aceito: 140, metadata: {} },
    valorRecursado: 1120,
  }), 1260)
})
