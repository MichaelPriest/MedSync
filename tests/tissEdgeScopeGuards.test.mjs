import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { classifyDemonstrativeResponse, classifyIncomingTissResponse } from '../supabase/functions/_shared/tissQueue.ts'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('wrapper genérico ou desconhecido nunca assume o tipo financeiro solicitado', () => {
  for (const detectedType of ['DEMONSTRATIVOS_RETORNO', 'DESCONHECIDO']) {
    const xml = '<demonstrativosRetorno><numeroProtocolo>123</numeroProtocolo></demonstrativosRetorno>'
    for (const expectedType of ['DEMONSTRATIVO_PAGAMENTO', 'DEMONSTRATIVO_ANALISE_CONTA']) {
      const messageType = classifyDemonstrativeResponse(xml, detectedType, expectedType)
      assert.equal(messageType, detectedType)
      const result = classifyIncomingTissResponse({ xml, httpStatus: 200, messageType, expectedType, responseProtocol: '123' })
      assert.equal(result.code, 'revisao')
      assert.equal(result.queueStatus, 'pendente')
      assert.equal(result.actionRequired, true)
    }
  }
})

test('auto conciliação recebe o tipo esperado do request e a unidade de origem', () => {
  const helper = read('supabase/functions/_shared/tissAutoConciliation.ts')
  const worker = read('supabase/functions/tiss-sync-worker/index.ts')
  assert.match(helper, /normalizeTissReturnXml\(xml, expectedType \? \{ type: expectedType \} : \{\}\)/)
  assert.match(worker, /safeAutoConciliation\(admin, convenio, scopedConfig, unidadeId, text, request\.expectedType\)/)
  assert.match(worker, /unidadeId,\s*providerCode:/s)
})

test('consulta automática de recurso fica restrita às conciliações do convênio e unidade', () => {
  const worker = read('supabase/functions/tiss-sync-worker/index.ts')
  const section = worker.slice(worker.indexOf('async function syncResources'), worker.indexOf('async function runConfig'))
  assert.match(section, /conciliacoes!inner/)
  assert.match(section, /\.eq\('conciliacoes\.convenio_id', convenio\.id\)/)
  assert.match(section, /\.eq\('conciliacoes\.unidade_id', unidadeId\)/)
  assert.doesNotMatch(section, /\.in\('conciliacao_id', conciliacaoIds\)/)
})

test('processador reaproveita tipo esperado de mensagens genéricas antigas', () => {
  const source = read('supabase/functions/processar-tiss-retorno/index.ts')
  assert.match(source, /asObject\(queue\.metadata\)\.tipo_esperado/)
  assert.match(source, /supported\.includes\(expectedType\)/)
  assert.match(source, /type: queueType/)
})

test('worker aceita homologação interna escopada sem ativar o agendamento global', () => {
  const worker = read('supabase/functions/tiss-sync-worker/index.ts')
  assert.match(worker, /requestedConvenios/)
  assert.match(worker, /requestedUnidades/)
  assert.match(worker, /scopedForce/)
  assert.match(worker, /if \(requestedConvenios\.length\) rawConfigQuery = rawConfigQuery\.in\('convenio_id', requestedConvenios\)/)
  assert.match(worker, /if \(!scopedForce && !shouldRun\(config\)\) continue/)
  assert.match(worker, /requestedTypes/)
  assert.match(worker, /requestedPaymentType/)
  assert.match(worker, /loadEffectiveIntegrationConfig/)
})

test('teste escopado pode limitar demonstrativos sem persistir flags de automação', () => {
  const worker = read('supabase/functions/tiss-sync-worker/index.ts')
  assert.match(worker, /allowedScopedTypes/)
  assert.match(worker, /tipos_demonstrativos: requestedTypes/)
  assert.match(worker, /tipo_demonstrativo_pagamento_auto: requestedPaymentType/)
  assert.doesNotMatch(worker, /sincronizacao_automatica:\s*true/)
})

test('integração TISS resolve credencial compartilhada apenas no servidor', () => {
  const integration = read('supabase/functions/integracao-tiss/index.ts')
  const credentials = read('supabase/functions/_shared/tissCredentials.ts')
  assert.match(integration, /resolveSharedIntegrationCredentials/)
  assert.match(credentials, /export async function resolveSharedIntegrationCredentials/)
  assert.match(credentials, /AUTH_FIELDS/)
  assert.match(credentials, /\.from\('convenios_integracao'\)/)
  assert.match(credentials, /_credential_source_resolved_id/)
  assert.doesNotMatch(credentials, /console\.log/)
})

test('lote tipado não perde PS/AMB/INT/EXA no vínculo financeiro', () => {
  const auto = read('supabase/functions/_shared/tissAutoConciliation.ts')
  const processor = read('supabase/functions/processar-tiss-retorno/index.ts')
  for (const source of [auto, processor]) {
    assert.match(source, /parseLotIdentity/)
    assert.match(source, /lotMatchesConciliation/)
    assert.match(source, /candidate\.reference === incoming\.reference/)
    assert.match(source, /!incoming\.type \|\| candidate\.type === incoming\.type/)
  }
  assert.doesNotMatch(processor, /const base = matches\.length \? matches : candidates/)
})

test('detalhe exibe competência por mês e ano em linguagem humana', () => {
  const details = read('src/pages/app/DetalhesConciliacao.jsx')
  assert.match(details, /'Janeiro'.*'Fevereiro'.*'Março'/s)
  assert.match(details, /MESES_COMPETENCIA\[mes - 1\]/)
})
