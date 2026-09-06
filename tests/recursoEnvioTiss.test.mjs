import assert from 'node:assert/strict'
import test from 'node:test'
import {
  filtrarRecursosPendentesEnvioTiss,
  recursoPodeSerEnviadoTiss,
} from '../src/utils/recursoEnvioTiss.js'

test('recurso sem protocolo e sem status terminal pode ser enviado', () => {
  assert.equal(recursoPodeSerEnviadoTiss({ status: 'pendente', numero_protocolo: null }), true)
  assert.equal(recursoPodeSerEnviadoTiss({ status: 'rascunho', numero_protocolo: '' }), true)
  assert.equal(recursoPodeSerEnviadoTiss({ status: 'aberto', numero_protocolo: null }), true)
})

test('recurso com protocolo nunca entra em novo envio automático', () => {
  assert.equal(recursoPodeSerEnviadoTiss({ status: 'pendente', numero_protocolo: 'REC-123' }), false)
  // O legado real do MedSync mantém muitos recursos como "aberto" mesmo depois
  // de protocolados. A presença do protocolo prevalece sobre o status e bloqueia reenvio.
  assert.equal(recursoPodeSerEnviadoTiss({ status: 'aberto', numero_protocolo: 'REC-LEGADO-456' }), false)
})

test('status protocolado ou terminal bloqueia reenvio mesmo sem protocolo preenchido', () => {
  for (const status of ['protocolado', 'deferido', 'indeferido', 'parcialmente_deferido', 'finalizado', 'encerrado', 'cancelado']) {
    assert.equal(recursoPodeSerEnviadoTiss({ status }), false, status)
  }
})

test('filtro devolve somente recursos realmente pendentes de envio', () => {
  const rows = [
    { id: '1', status: 'pendente' },
    { id: '2', status: 'protocolado' },
    { id: '3', status: 'pendente', numero_protocolo: 'P3' },
    { id: '4', status: 'rascunho' },
    { id: '5', status: 'aberto', numero_protocolo: 'P5' },
  ]
  assert.deepEqual(filtrarRecursosPendentesEnvioTiss(rows).map((item) => item.id), ['1', '4'])
})
