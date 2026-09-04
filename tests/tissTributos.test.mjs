import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularTributosOperadora, ratearValorEmCentavos, somarValoresMonetarios } from '../src/utils/tissTributos.js'

test('tributos da operadora usam somente débitos tributários TISS do XML', () => {
  const resultado = calcularTributosOperadora([
    { indicador: 'D', tipo_debito_credito: '01', valor: 21.00 },
    { indicador: 'D', tipo_debito_credito: '02', valor: 0.00 },
    { indicador: 'D', tipo_debito_credito: '03', valor: 0.00 },
    { indicador: 'D', tipo_debito_credito: '04', valor: 9.10 },
    { indicador: 'D', tipo_debito_credito: '05', valor: 42.00 },
    { indicador: 'D', tipo_debito_credito: '06', valor: 14.00 },
    { indicador: 'D', tipo_debito_credito: '07', valor: 50.00 }
  ])

  assert.equal(resultado.total, 86.10)
  assert.deepEqual(resultado.detalhamento, {
    '01': 21,
    '02': 0,
    '03': 0,
    '04': 9.1,
    '05': 42,
    '06': 14
  })
})

test('não inventa 6,15% quando XML não informa tributos tributários', () => {
  const resultado = calcularTributosOperadora([
    { indicador: 'D', tipo_debito_credito: '07', valor: 100 }
  ])
  assert.equal(resultado.total, 0)
})

test('rateio do XML 519626312 fecha exatamente R$ 86,10', () => {
  const rateio = ratearValorEmCentavos(86.10, [280, 140, 140, 840])
  assert.deepEqual(rateio, [17.22, 8.61, 8.61, 51.66])
  assert.equal(somarValoresMonetarios(rateio), 86.10)
})

test('rateio em centavos preserva o total mesmo com arredondamento', () => {
  const rateio = ratearValorEmCentavos(10, [1, 1, 1])
  assert.equal(somarValoresMonetarios(rateio), 10)
})
