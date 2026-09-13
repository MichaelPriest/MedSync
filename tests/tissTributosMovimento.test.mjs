import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularTributosOperadora } from '../src/utils/tissTributos.js'
import { ratearTributosMovimento, validarFechamentoTributosMovimento } from '../src/utils/tissTributosMovimento.js'

const debitos = [
  { indicador: 'D', tipo_debito_credito: '01', valor: 12.34 },
  { indicador: 'D', tipo_debito_credito: '02', valor: 0 },
  { indicador: 'D', tipo_debito_credito: '04', valor: 4.56 },
  { indicador: 'D', tipo_debito_credito: '05', valor: 21.78 },
  { indicador: 'D', tipo_debito_credito: '06', valor: 7.32 },
  { indicador: 'D', tipo_debito_credito: '07', valor: 99.99 },
]

const protocolos = [
  {
    numeroProtocolo: 'P1', valorLiberado: 280,
    guias: [
      { numeroGuiaPrestador: 'G1', valorLiberado: 140 },
      { numeroGuiaPrestador: 'G2', valorLiberado: 140 },
    ],
  },
  {
    numeroProtocolo: 'P2', valorLiberado: 840,
    guias: [
      { numeroGuiaPrestador: 'G3', valorLiberado: 280 },
      { numeroGuiaPrestador: 'G4', valorLiberado: 560 },
    ],
  },
]

test('rateia cada natureza primeiro por protocolo e depois por guia com fechamento exato', () => {
  const resultado = calcularTributosOperadora(debitos)
  const rateio = ratearTributosMovimento(resultado, protocolos)
  const fechamento = validarFechamentoTributosMovimento(resultado, rateio)

  assert.equal(rateio.length, 2)
  assert.equal(rateio[0].guias.length, 2)
  assert.equal(rateio[1].guias.length, 2)
  assert.equal(fechamento.ok, true)
  assert.deepEqual(fechamento.esperados, fechamento.rateados)
})

test('preserva zero explícito e null para natureza ausente em protocolo e guia', () => {
  const resultado = calcularTributosOperadora(debitos)
  const rateio = ratearTributosMovimento(resultado, protocolos)

  for (const item of rateio) {
    assert.notEqual(item.tributos.valor_iss, null)
    assert.equal(item.tributos.valor_inss, null)
    for (const guia of item.guias) {
      assert.notEqual(guia.tributos.valor_iss, null)
      assert.equal(guia.tributos.valor_inss, null)
    }
  }
})

test('código 07 não contamina nenhum nível do rateio tributário', () => {
  const resultado = calcularTributosOperadora(debitos)
  const rateio = ratearTributosMovimento(resultado, protocolos)
  const totalRateado = rateio.reduce((soma, item) => soma + Number(item.tributos.valor_tributos || 0), 0)

  assert.equal(resultado.total, 45.99)
  assert.equal(Number(totalRateado.toFixed(2)), 45.99)
})

test('não inventa detalhamento quando o demonstrativo não traz códigos tributários', () => {
  const resultado = calcularTributosOperadora([{ indicador: 'D', tipo_debito_credito: '07', valor: 10 }])
  const rateio = ratearTributosMovimento(resultado, protocolos)

  for (const item of rateio) {
    assert.equal(item.tributos.valor_tributos, null)
    assert.equal(item.tributos.valor_irrf, null)
    for (const guia of item.guias) {
      assert.equal(guia.tributos.valor_tributos, null)
      assert.equal(guia.tributos.valor_irrf, null)
    }
  }
})
