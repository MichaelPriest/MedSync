import assert from 'node:assert/strict'
import test from 'node:test'
import { calcularTributosOperadora, criarPayloadTributosPersistiveis, ratearTributosPersistiveis, somarValoresMonetarios } from '../src/utils/tissTributos.js'

test('preserva natureza ausente como null e zero explícito como 0.00', () => {
  const calculado = calcularTributosOperadora([
    { indicador: 'D', tipo_debito_credito: '01', valor: 12.34 },
    { indicador: 'D', tipo_debito_credito: '02', valor: 0 },
    { indicador: 'D', tipo_debito_credito: '07', valor: 99.99 }
  ])

  assert.deepEqual(calculado.naturezasPresentes.sort(), ['irrf', 'iss'])
  assert.equal(calculado.detalhamentoPersistivel.irrf, 12.34)
  assert.equal(calculado.detalhamentoPersistivel.iss, 0)
  assert.equal(calculado.detalhamentoPersistivel.inss, null)

  const payload = criarPayloadTributosPersistiveis(calculado)
  assert.equal(payload.valor_irrf, 12.34)
  assert.equal(payload.valor_iss, 0)
  assert.equal(payload.valor_inss, null)
  assert.equal(payload.valor_pis, null)
  assert.equal(payload.valor_cofins, null)
  assert.equal(payload.valor_csll, null)
  assert.equal(payload.valor_tributos, 12.34)
})

test('sem códigos tributários explícitos não inventa valor_tributos', () => {
  const calculado = calcularTributosOperadora([
    { indicador: 'D', tipo_debito_credito: '07', valor: 80 },
    { indicador: 'C', tipo_debito_credito: '01', valor: 20 }
  ])

  const payload = criarPayloadTributosPersistiveis(calculado)
  assert.equal(payload.valor_tributos, null)
  assert.equal(payload.valor_irrf, null)
  assert.equal(payload.valor_iss, null)
  assert.equal(payload.valor_inss, null)
  assert.equal(payload.valor_pis, null)
  assert.equal(payload.valor_cofins, null)
  assert.equal(payload.valor_csll, null)
})

test('soma somente códigos 01 a 06 e mantém total exatamente conciliado', () => {
  const calculado = calcularTributosOperadora([
    { indicador: '1', tipo_debito_credito: '01', valor: 10.01 },
    { indicador: 'D', tipo_debito_credito: '04', valor: 2.02 },
    { indicador: 'DEBITO', tipo_debito_credito: '05', valor: 3.03 },
    { indicador: 'DÉBITO', tipo_debito_credito: '06', valor: 4.04 },
    { indicador: 'D', tipo_debito_credito: '08', valor: 500 },
    { indicador: 'D', tipo_debito_credito: '09', valor: 500 }
  ])

  const payload = criarPayloadTributosPersistiveis(calculado)
  assert.equal(payload.valor_irrf, 10.01)
  assert.equal(payload.valor_pis, 2.02)
  assert.equal(payload.valor_cofins, 3.03)
  assert.equal(payload.valor_csll, 4.04)
  assert.equal(payload.valor_tributos, 19.1)
})

test('rateio persistível fecha cada natureza em centavos e mantém ausências como null', () => {
  const calculado = calcularTributosOperadora([
    { indicador: 'D', tipo_debito_credito: '01', valor: 10.01 },
    { indicador: 'D', tipo_debito_credito: '02', valor: 0 },
    { indicador: 'D', tipo_debito_credito: '04', valor: 2.02 },
    { indicador: 'D', tipo_debito_credito: '05', valor: 3.03 },
    { indicador: 'D', tipo_debito_credito: '06', valor: 4.04 }
  ])

  const rateio = ratearTributosPersistiveis(calculado, [1, 1, 1])
  assert.equal(rateio.length, 3)
  assert.equal(somarValoresMonetarios(rateio.map(item => item.valor_irrf)), 10.01)
  assert.equal(somarValoresMonetarios(rateio.map(item => item.valor_iss)), 0)
  assert.equal(somarValoresMonetarios(rateio.map(item => item.valor_pis)), 2.02)
  assert.equal(somarValoresMonetarios(rateio.map(item => item.valor_cofins)), 3.03)
  assert.equal(somarValoresMonetarios(rateio.map(item => item.valor_csll)), 4.04)
  assert.ok(rateio.every(item => item.valor_inss === null))
  assert.equal(somarValoresMonetarios(rateio.map(item => item.valor_tributos)), 19.1)
})

test('rateio sem códigos 01 a 06 não fabrica zero persistível', () => {
  const calculado = calcularTributosOperadora([
    { indicador: 'D', tipo_debito_credito: '07', valor: 50 }
  ])

  const rateio = ratearTributosPersistiveis(calculado, [100, 200])
  assert.equal(rateio.length, 2)
  for (const item of rateio) {
    assert.equal(item.valor_tributos, null)
    assert.equal(item.valor_irrf, null)
    assert.equal(item.valor_iss, null)
    assert.equal(item.valor_inss, null)
    assert.equal(item.valor_pis, null)
    assert.equal(item.valor_cofins, null)
    assert.equal(item.valor_csll, null)
  }
})
