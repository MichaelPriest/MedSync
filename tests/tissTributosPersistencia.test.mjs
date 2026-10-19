import test from 'node:test'
import assert from 'node:assert/strict'
import { calcularTributosOperadora } from '../src/utils/tissTributos.js'
import {
  CAMPOS_TRIBUTOS_TISS,
  mesclarTributosNoPayload,
  prepararPersistenciaTributosMovimento,
  selecionarTributosPersistiveis,
} from '../src/utils/tissTributosPersistencia.js'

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
    numeroProtocolo: 'P1', numeroLote: 'AMB/100', valorLiberado: 280,
    guias: [
      { numeroGuiaPrestador: 'G1', numeroGuiaOperadora: 'O1', valorLiberado: 140 },
      { numeroGuiaPrestador: 'G2', numeroGuiaOperadora: 'O2', valorLiberado: 140 },
    ],
  },
  {
    numeroProtocolo: 'P2', numeroLote: 'AMB/200', valorLiberado: 840,
    guias: [
      { numeroGuiaPrestador: 'G3', numeroGuiaOperadora: 'O3', valorLiberado: 280 },
      { numeroGuiaPrestador: 'G4', numeroGuiaOperadora: 'O4', valorLiberado: 560 },
    ],
  },
]

test('prepara payload persistível por protocolo e guia com fechamento validado', () => {
  const resultado = calcularTributosOperadora(debitos)
  const persistencia = prepararPersistenciaTributosMovimento(resultado, protocolos)

  assert.equal(persistencia.fechamento.ok, true)
  assert.equal(persistencia.protocolos.length, 2)
  assert.equal(persistencia.protocolos[0].numero_protocolo, 'P1')
  assert.equal(persistencia.protocolos[0].numero_lote, 'AMB/100')
  assert.equal(persistencia.protocolos[0].guias[0].numero_guia_prestador, 'G1')
  assert.equal(persistencia.protocolos[1].guias[1].numero_guia_operadora, 'O4')
})

test('payload persistível preserva null para ausente e zero para natureza explícita', () => {
  const resultado = calcularTributosOperadora(debitos)
  const persistencia = prepararPersistenciaTributosMovimento(resultado, protocolos)

  for (const protocolo of persistencia.protocolos) {
    assert.notEqual(protocolo.tributos.valor_iss, null)
    assert.equal(protocolo.tributos.valor_inss, null)
    for (const guia of protocolo.guias) {
      assert.notEqual(guia.tributos.valor_iss, null)
      assert.equal(guia.tributos.valor_inss, null)
    }
  }
})

test('seleciona somente campos tributários permitidos para persistência', () => {
  const tributos = selecionarTributosPersistiveis({
    valor_irrf: 10,
    valor_iss: 0,
    valor_pago: 999,
    valor_glosa: 999,
    status: 'paga',
  })

  assert.deepEqual(Object.keys(tributos), CAMPOS_TRIBUTOS_TISS)
  assert.equal(tributos.valor_irrf, 10)
  assert.equal(tributos.valor_iss, 0)
  assert.equal(tributos.valor_inss, null)
  assert.equal('valor_pago' in tributos, false)
  assert.equal('valor_glosa' in tributos, false)
  assert.equal('status' in tributos, false)
})

test('mesclagem tributária não infere nem modifica pagamento glosa ou status', () => {
  const original = { valor_pago: 321, valor_glosa: 12, status: 'pendente', observacao: 'original' }
  const payload = mesclarTributosNoPayload(original, {
    valor_irrf: 5,
    valor_pago: 999,
    valor_glosa: 999,
    status: 'paga',
  })

  assert.equal(payload.valor_pago, 321)
  assert.equal(payload.valor_glosa, 12)
  assert.equal(payload.status, 'pendente')
  assert.equal(payload.observacao, 'original')
  assert.equal(payload.valor_irrf, 5)
})
