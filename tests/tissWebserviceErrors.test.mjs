import test from 'node:test'
import assert from 'node:assert/strict'
import { explainTissWebserviceError, formatTissTechnicalDetail } from '../src/lib/tissWebserviceErrors.js'

test('traduz RemetenteInvalido sem perder detalhe técnico', () => {
  const result = explainTissWebserviceError('Orizon: Remetente inválido (RemetenteInvalido).')
  assert.equal(result.code, 'REMETENTE_INVALIDO')
  assert.match(result.message, /não reconheceu o prestador\/remetente/i)
  assert.match(formatTissTechnicalDetail(result), /RemetenteInvalido/)
})

test('traduz erro genérico non-2xx da Edge Function', () => {
  const result = explainTissWebserviceError('Edge Function returned a non-2xx status code')
  assert.equal(result.code, 'EDGE_FUNCTION_HTTP_ERROR')
  assert.match(result.message, /backend do WebService recusou/i)
})

test('prioriza timeout e indisponibilidade por HTTP', () => {
  assert.equal(explainTissWebserviceError('Tempo limite excedido ao chamar o webservice da operadora.').code, 'TIMEOUT_WEBSERVICE')
  assert.equal(explainTissWebserviceError('Operadora respondeu HTTP 503.').code, 'TRANSPORTE_TISS')
})

test('mantém erro desconhecido sem inventar diagnóstico', () => {
  const result = explainTissWebserviceError('Falha específica ainda não catalogada')
  assert.equal(result.code, 'ERRO_WEBSERVICE')
  assert.equal(result.message, 'Falha específica ainda não catalogada')
  assert.equal(result.translated, false)
})
