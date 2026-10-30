import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularElegibilidadeReanalise, consolidarInstancias, nomeInstancia } from '../src/utils/recursoInstancias.js'

const recurso = { id: 'rec-1', glosa_id: 'g1', status: 'indeferido', valor_solicitado: 1000, valor_deferido: 300, valor_indeferido: 700 }

test('permite preparar réplica apenas do saldo indeferido original', () => {
  assert.deepEqual(calcularElegibilidadeReanalise({ recurso }), {
    proxima: 2, saldo: 700, instanciaAnteriorId: null,
    motivo: 'Réplica disponível para preparação de rascunho. Prazo e canal exigem conferência.',
  })
})
test('impede contestação sem indeferimento ou glosa identificada', () => {
  assert.equal(calcularElegibilidadeReanalise({ recurso: { ...recurso, status: 'protocolado' } }).proxima, null)
  assert.equal(calcularElegibilidadeReanalise({ recurso: { ...recurso, glosa_id: null } }).proxima, null)
})
test('réplica aguardando decisão não permite tréplica', () => {
  assert.equal(calcularElegibilidadeReanalise({ recurso, instancias: [{ id: 'r2', instancia: 2, status: 'protocolado' }] }).proxima, null)
})
test('tréplica limitada ao indeferimento da réplica', () => {
  const instancias = [{ id:'r2', instancia: 2, status:'parcialmente_deferido', valor_contestado: 700, valor_deferido: 400, valor_indeferido: 300 }]
  const e = calcularElegibilidadeReanalise({ recurso, instancias })
  assert.equal(e.proxima, 3)
  assert.equal(e.saldo, 300)
  assert.equal(e.instanciaAnteriorId, 'r2')
  assert.equal(calcularElegibilidadeReanalise({ recurso, instancias: [...instancias, { instancia: 3, id: 'r3' }] }).proxima, null)
})
test('nunca contabiliza valores reapresentados em duplicidade', () => {
  const instancias = [
    { instancia: 2, valor_contestado: 700, valor_deferido: 400, valor_indeferido: 300 },
    { instancia: 3, valor_contestado: 300, valor_deferido: 200, valor_indeferido: 100 },
  ]
  assert.deepEqual(consolidarInstancias(recurso, instancias), {
    valor_original: 1000, deferido_acumulado: 900, indeferido_original: 700,
    indeferido_residual: 100, reapresentado_2: 700, reapresentado_3: 300,
  })
  assert.equal(nomeInstancia(3), 'Tréplica')
})
test('legado com indeferimento sem coluna preenchida usa saldo solicitado menos deferido', () => {
  assert.equal(calcularElegibilidadeReanalise({ recurso: { ...recurso, valor_indeferido: 0 } }).saldo, 700)
})

test('bloqueia réplica de glosa já aceita, inclusive se recurso anterior estava indeferido', () => {
  assert.equal(calcularElegibilidadeReanalise({
    recurso, glosa: { status: 'aceito' }, instancias: [],
  }).proxima, null)
  assert.match(calcularElegibilidadeReanalise({
    recurso, glosa: { status: 'pendente', data_aceite: '2026-10-29' }, instancias: [],
  }).motivo, /Glosa aceita/)
})
