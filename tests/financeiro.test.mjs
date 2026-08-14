import test from 'node:test'
import assert from 'node:assert/strict'
import {
  arredondarMoeda,
  calcularResultadoRecurso,
  calcularSaldoRecurso,
  isStatusGlosaAceita
} from '../src/utils/financeiro.js'

test('reconhece os status históricos de aceite de glosa', () => {
  for (const status of ['aceito', 'aceita', 'deferida']) assert.equal(isStatusGlosaAceita(status), true)
  assert.equal(isStatusGlosaAceita('em_recurso'), false)
})

test('calcula deferimento total sem ultrapassar o solicitado', () => {
  assert.deepEqual(calcularResultadoRecurso(160, 200), {
    solicitado: 160, deferido: 160, indeferido: 0, status: 'deferido'
  })
})

test('calcula deferimento parcial e indeferimento', () => {
  assert.deepEqual(calcularResultadoRecurso(320, 160), {
    solicitado: 320, deferido: 160, indeferido: 160, status: 'parcialmente_deferido'
  })
})

test('calcula saldo considerando indeferido consolidado ou legado no metadata', () => {
  assert.equal(calcularSaldoRecurso({ valor_solicitado: 320, valor_deferido: 120, valor_indeferido: 80 }), 120)
  assert.equal(calcularSaldoRecurso({ valor_solicitado: 320, valor_deferido: 120, metadata: { valor_indeferido: 80 } }), 120)
})

test('arredonda valores monetários sem resíduos binários', () => {
  assert.equal(arredondarMoeda(0.1 + 0.2), 0.3)
})
