import test from 'node:test'
import assert from 'node:assert/strict'
import { explainTissWebserviceError, formatTissTechnicalDetail } from '../src/lib/tissWebserviceErrors.js'

test('traduz RemetenteInvalido Orizon como elegibilidade do Fature sem sugerir troca cega de credencial', () => {
  const result = explainTissWebserviceError('Orizon: Remetente inválido (RemetenteInvalido).')
  assert.equal(result.code, 'ORIZON_REMETENTE_INVALIDO')
  assert.match(result.title, /Orizon\/Fature/i)
  assert.match(result.message, /elegibilidade do prestador\/remetente/i)
  assert.match(result.message, /Login Web Services/i)
  assert.match(result.message, /não altere login ou Chave de Transmissão apenas por este fault/i)
  assert.match(formatTissTechnicalDetail(result), /RemetenteInvalido/)
})

test('mantém tradução genérica de RemetenteInvalido para outros providers', () => {
  const result = explainTissWebserviceError('Remetente inválido (RemetenteInvalido).')
  assert.equal(result.code, 'REMETENTE_INVALIDO')
  assert.match(result.message, /não reconheceu o prestador\/remetente/i)
})

test('traduz erro genérico non-2xx da Edge Function', () => {
  const result = explainTissWebserviceError('Edge Function returned a non-2xx status code')
  assert.equal(result.code, 'EDGE_FUNCTION_HTTP_ERROR')
  assert.match(result.message, /backend do WebService recusou/i)
})

test('explica certificado ausente e reset de conexão Orizon', () => {
  const missing = explainTissWebserviceError('Certificado digital Orizon não configurado. O WebService exige autenticação cliente mTLS.')
  assert.equal(missing.code, 'CERTIFICADO_NAO_CONFIGURADO')
  assert.match(missing.message, /certificado digital cliente/i)

  const reset = explainTissWebserviceError('Connection reset by peer (os error 104)')
  assert.equal(reset.code, 'CONEXAO_RESETADA')
  assert.match(reset.message, /ponta remota/i)
})

test('diferencia DNS, TLS e ambiente inconsistente', () => {
  assert.equal(explainTissWebserviceError('getaddrinfo ENOTFOUND wsp.operadora.com.br').code, 'FALHA_DNS')
  assert.equal(explainTissWebserviceError('TLS handshake failed: unknown CA').code, 'FALHA_TLS')
  assert.equal(explainTissWebserviceError('Ambiente inconsistente: PRODUCTION usando endpoint de homologação').code, 'AMBIENTE_INCONSISTENTE')
})

test('prioriza timeout, autenticação e indisponibilidade por HTTP', () => {
  assert.equal(explainTissWebserviceError('Tempo limite excedido ao chamar o webservice da operadora.').code, 'TIMEOUT_WEBSERVICE')
  assert.equal(explainTissWebserviceError('Operadora respondeu HTTP 401.').code, 'LOGIN_INVALIDO')
  assert.equal(explainTissWebserviceError('Operadora respondeu HTTP 503.').code, 'TRANSPORTE_TISS')
})

test('mantém erro desconhecido sem inventar diagnóstico', () => {
  const result = explainTissWebserviceError('Falha específica ainda não catalogada')
  assert.equal(result.code, 'ERRO_WEBSERVICE')
  assert.equal(result.message, 'Falha específica ainda não catalogada')
  assert.equal(result.translated, false)
})
