import assert from 'node:assert/strict'
import test from 'node:test'
import { resolverProtocoloGlosa } from '../src/utils/protocoloGlosa.js'

test('resolve protocolo da glosa do lote AMB/423 pelos metadados do lote', () => {
  const conciliacao = {
    numero_lote: 'AMB/423',
    protocolo: '340226822186',
    metadata: {
      protocolo: '226822186',
      xml_processado: { numero_protocolo: '340226822186' },
      protocolos: [{ numero: '226822186', tipo: 'manual' }],
    },
  }
  const recurso = {
    metadata: { protocolo_geral: '123456789' },
    glosas: { metadata: { origem: 'importacao_xml' } },
  }

  assert.deepEqual(resolverProtocoloGlosa(recurso, conciliacao), {
    protocolo: '226822186',
    conflito: false,
  })
})

test('prioriza protocolo explicitamente associado à glosa', () => {
  assert.deepEqual(resolverProtocoloGlosa(
    { glosas: { metadata: { numero_protocolo: 'GL-123' } } },
    { metadata: { protocolo: 'LOTE-456' } },
  ), { protocolo: 'GL-123', conflito: false })
})

test('não usa protocolo da conciliação como substituto do protocolo da glosa', () => {
  assert.deepEqual(resolverProtocoloGlosa(
    { metadata: { protocolo_geral: '123456789' } },
    { protocolo: '340226822186', metadata: { xml_processado: { numero_protocolo: '340226822186' } } },
  ), { protocolo: '', conflito: false })
})


test('resolve protocolo_geral quando o recurso veio de lote de glosas', () => {
  assert.deepEqual(resolverProtocoloGlosa(
    { metadata: { origem: 'LOTE_GLOSA', protocolo_geral: '340226805420' } },
    {
      numero_lote: 'AMB/417',
      protocolo: '340226805420',
      metadata: { xml_processado: { numero_protocolo: '340226805420' } },
    },
  ), { protocolo: '340226805420', conflito: false })
})

test('informa conflito quando o lote tem mais de um protocolo de glosa possível', () => {
  assert.deepEqual(resolverProtocoloGlosa({}, {
    metadata: { protocolo: 'P-1', protocolos: [{ numero: 'P-2' }] },
  }), { protocolo: '', conflito: true })
})


test('prioriza coluna numero_protocolo_origem para gerar recurso sem usar protocolo de retorno', () => {
  assert.deepEqual(resolverProtocoloGlosa(
    {
      numero_protocolo: 'PROTOCOLO-OPERADORA-RECURSO',
      numero_protocolo_origem: 'PROTOCOLO-FATURAMENTO',
      metadata: { origem: 'XML_RECURSO_GLOSA' },
    },
    { protocolo: 'PROTOCOLO-CONCILIACAO' },
  ), { protocolo: 'PROTOCOLO-FATURAMENTO', conflito: false })
})
