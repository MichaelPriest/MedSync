import test from 'node:test'
import assert from 'node:assert/strict'
import {
  ALIQUOTA_TRIBUTOS_NF,
  arredondarMoeda,
  calcularLiquidoOperadora,
  calcularResultadoRecurso,
  calcularSaldoRecurso,
  calcularTributosNfEstimados,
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

test('mantém tributo NF estimado separado dos tributos informados pela operadora', () => {
  assert.equal(ALIQUOTA_TRIBUTOS_NF, 0.0615)
  assert.equal(calcularTributosNfEstimados(1000), 61.5)
})

test('calcula líquido da operadora somente com valores efetivamente informados', () => {
  assert.equal(calcularLiquidoOperadora({
    valorLiberadoBruto: 1000,
    tributosOperadora: 50,
    debitos: 20,
    creditos: 10
  }), 940)
})
