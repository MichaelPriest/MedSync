import test from 'node:test'
import assert from 'node:assert/strict'
import {
  criarIndicePersistenciaTributos,
  localizarTributosGuia,
  localizarTributosProtocolo,
} from '../src/utils/tissTributosPersistenciaIndex.js'

const persistencia = {
  protocolos: [
    {
      numero_protocolo: 'P1',
      numero_lote: 'AMB/100',
      tributos: { valor_irrf: 10, valor_tributos: 10 },
      guias: [
        { numero_guia_prestador: 'G1', numero_guia_operadora: 'O1', tributos: { valor_irrf: 4, valor_tributos: 4 } },
        { numero_guia_prestador: 'G2', numero_guia_operadora: 'O2', tributos: { valor_irrf: 6, valor_tributos: 6 } },
      ],
    },
    {
      numero_protocolo: 'P2',
      numero_lote: 'AMB/200',
      tributos: { valor_irrf: 20, valor_tributos: 20 },
      guias: [
        { numero_guia_prestador: 'G3', numero_guia_operadora: 'O3', tributos: { valor_irrf: 20, valor_tributos: 20 } },
      ],
    },
  ],
}

test('localiza protocolo por combinação exata de protocolo e lote', () => {
  const indice = criarIndicePersistenciaTributos(persistencia)
  const protocolo = localizarTributosProtocolo(indice, { numeroProtocolo: 'P1', numeroLote: 'AMB/100' })
  assert.equal(protocolo?.tributos?.valor_irrf, 10)
})

test('localiza guia dentro do protocolo sem cruzar lotes', () => {
  const indice = criarIndicePersistenciaTributos(persistencia)
  const protocolo = localizarTributosProtocolo(indice, { numeroProtocolo: 'P1', numeroLote: 'AMB/100' })
  const guia = localizarTributosGuia(indice, protocolo, { numeroGuiaPrestador: 'G2', numeroGuiaOperadora: 'O2' })
  assert.equal(guia?.tributos?.valor_irrf, 6)
})

test('não retorna correspondência ambígua por protocolo isolado', () => {
  const indice = criarIndicePersistenciaTributos({
    protocolos: [
      { numero_protocolo: 'P1', numero_lote: 'A', tributos: {}, guias: [] },
      { numero_protocolo: 'P1', numero_lote: 'B', tributos: {}, guias: [] },
    ],
  })
  assert.equal(localizarTributosProtocolo(indice, { numeroProtocolo: 'P1' }), null)
})

test('não retorna guia ambígua quando o mesmo número aparece duas vezes', () => {
  const dados = {
    protocolos: [{
      numero_protocolo: 'P1', numero_lote: 'A', tributos: {},
      guias: [
        { numero_guia_prestador: 'G1', numero_guia_operadora: 'O1', tributos: { valor_irrf: 1 } },
        { numero_guia_prestador: 'G1', numero_guia_operadora: 'O2', tributos: { valor_irrf: 2 } },
      ],
    }],
  }
  const indice = criarIndicePersistenciaTributos(dados)
  const protocolo = localizarTributosProtocolo(indice, { numeroProtocolo: 'P1', numeroLote: 'A' })
  assert.equal(localizarTributosGuia(indice, protocolo, { numeroGuiaPrestador: 'G1' }), null)
  assert.equal(localizarTributosGuia(indice, protocolo, { numeroGuiaPrestador: 'G1', numeroGuiaOperadora: 'O2' })?.tributos?.valor_irrf, 2)
})
