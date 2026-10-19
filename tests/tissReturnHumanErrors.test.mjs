import test from 'node:test'
import assert from 'node:assert/strict'
import { obterLeituraHumanaTiss } from '../src/utils/tissRetornoHumano.js'

test('caixa TISS traduz certificado ausente e orienta configuração', () => {
  const leitura = obterLeituraHumanaTiss({
    status_processamento: 'erro',
    erro_processamento: 'Certificado digital Orizon não configurado. O WebService exige autenticação cliente mTLS.',
  })

  assert.match(leitura.summary, /certificado digital cliente/i)
  assert.match(leitura.nextAction, /Configurações > Integração/i)
  assert.equal(leitura.webserviceCode, 'CERTIFICADO_NAO_CONFIGURADO')
  assert.equal(leitura.effect, 'Nenhuma alteração automática confirmada')
})

test('caixa TISS traduz reset remoto sem sugerir correção financeira', () => {
  const leitura = obterLeituraHumanaTiss({
    status_processamento: 'erro',
    erro_processamento: 'Connection reset by peer (os error 104)',
  })

  assert.match(leitura.summary, /ponta remota/i)
  assert.match(leitura.nextAction, /certificado\/TLS/i)
  assert.match(leitura.nextAction, /Não altere dados financeiros/i)
  assert.equal(leitura.webserviceCode, 'CONEXAO_RESETADA')
})

test('ambiguidade de conciliação continua tendo prioridade sobre tradução genérica', () => {
  const leitura = obterLeituraHumanaTiss({
    status_processamento: 'erro',
    erro_processamento: 'Foram encontradas mais de uma conciliação possível para este retorno.',
  })

  assert.match(leitura.summary, /duas ou mais conciliações/i)
  assert.match(leitura.nextAction, /Nenhum valor foi alterado automaticamente/i)
  assert.equal(leitura.webserviceCode, undefined)
})
