import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularTributosOperadora, obterBaseRateioPagamento, ratearTributosPorNatureza, ratearValorEmCentavos, somarValoresMonetarios } from '../src/utils/tissTributos.js'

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
  assert.deepEqual(resultado.detalhamentoPorNatureza, {
    irrf: 21,
    iss: 0,
    inss: 0,
    pis: 9.1,
    cofins: 42,
    csll: 14
  })
})

test('não inventa 6,15% quando XML não informa tributos tributários', () => {
  const resultado = calcularTributosOperadora([
    { indicador: 'D', tipo_debito_credito: '07', valor: 100 }
  ])
  assert.equal(resultado.total, 0)
  assert.deepEqual(resultado.detalhamentoPorNatureza, {
    irrf: 0,
    iss: 0,
    inss: 0,
    pis: 0,
    cofins: 0,
    csll: 0
  })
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

test('rateia cada natureza separadamente e preserva fechamento por tributo', () => {
  const tributos = { irrf: 21, iss: 0, inss: 0, pis: 9.1, cofins: 42, csll: 14 }
  const rateio = ratearTributosPorNatureza(tributos, [280, 140, 140, 840])

  assert.equal(rateio.length, 4)
  assert.equal(somarValoresMonetarios(rateio.map(item => item.irrf)), 21)
  assert.equal(somarValoresMonetarios(rateio.map(item => item.pis)), 9.1)
  assert.equal(somarValoresMonetarios(rateio.map(item => item.cofins)), 42)
  assert.equal(somarValoresMonetarios(rateio.map(item => item.csll)), 14)
  assert.equal(somarValoresMonetarios(rateio.map(item => item.valor_tributos)), 86.1)
})


test('valor liberado zero explícito não usa valor processado como base de tributos', () => {
  assert.equal(obterBaseRateioPagamento({
    valorLiberado: 0,
    valorProcessado: 2020,
    valorInformado: 2020,
    possuiValorLiberado: true
  }), 0)
})

test('quando valor liberado não existe, mantém fallback legado para processado', () => {
  assert.equal(obterBaseRateioPagamento({
    valorLiberado: 0,
    valorProcessado: 560,
    valorInformado: 560,
    possuiValorLiberado: false
  }), 560)
})

test('XML 521529221 aplica R$ 42,78 somente ao lote efetivamente liberado', () => {
  const protocolos = [
    { valorLiberado: 0, valorProcessado: 2020, valorInformado: 2020, possuiValorLiberado: true },
    { valorLiberado: 560, valorProcessado: 560, valorInformado: 560, possuiValorLiberado: true },
    { valorLiberado: 0, valorProcessado: 140, valorInformado: 140, possuiValorLiberado: true },
    { valorLiberado: 0, valorProcessado: 280, valorInformado: 280, possuiValorLiberado: true },
    { valorLiberado: 0, valorProcessado: 260, valorInformado: 260, possuiValorLiberado: true },
    { valorLiberado: 0, valorProcessado: 820, valorInformado: 820, possuiValorLiberado: true }
  ]
  const bases = protocolos.map(obterBaseRateioPagamento)
  assert.deepEqual(bases, [0, 560, 0, 0, 0, 0])
  assert.deepEqual(ratearValorEmCentavos(42.78, bases), [0, 42.78, 0, 0, 0, 0])
})
