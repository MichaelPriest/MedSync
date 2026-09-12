import test from 'node:test'
import assert from 'node:assert/strict'

import {
  extractLoteCandidates,
  extractProtocolCandidates,
  selectProtocolCandidate,
} from '../src/lib/protocolOcr.js'

test('prioriza protocolo explícito e rejeita CNPJ solto', () => {
  const text = `
    OPERADORA EXEMPLO LTDA CNPJ 12.345.678/0001-99
    Protocolo de recebimento: 1168970737
    Lote: 78791
  `

  const result = selectProtocolCandidate(text)
  assert.equal(result.candidate?.value, '1168970737')
  assert.equal(result.requiresConfirmation, false)
  assert.equal(result.candidates.some((item) => item.value === '12345678000199'), false)
})

test('reconhece lote numérico curto e lote prefixado', () => {
  assert.deepEqual(extractLoteCandidates('Lote: 78791'), ['78791'])
  assert.deepEqual(extractLoteCandidates('Número do lote AMB/68733'), ['AMB/68733'])
})

test('não trata registro ANS como protocolo quando o contexto identifica ANS', () => {
  const candidates = extractProtocolCandidates('Registro ANS: 000701 Protocolo: 1168970737')
  assert.equal(candidates[0]?.value, '1168970737')
  assert.equal(candidates.some((item) => item.value === '000701'), false)
})

test('exige confirmação quando só há número solto com baixa confiança', () => {
  const result = selectProtocolCandidate('Documento recebido. Referência 1234567890.')
  assert.equal(result.candidate?.value, '1234567890')
  assert.equal(result.requiresConfirmation, true)
})

test('não inventa protocolo quando não há candidato válido', () => {
  const result = selectProtocolCandidate('Sem protocolo informado pela operadora.')
  assert.equal(result.candidate, null)
  assert.equal(result.requiresConfirmation, true)
})
