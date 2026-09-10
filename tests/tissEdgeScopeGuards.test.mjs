import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('wrapper genérico de demonstrativos usa somente tipo esperado específico', () => {
  const source = read('supabase/functions/_shared/tissQueue.ts')
  assert.match(source, /detectedType === 'DEMONSTRATIVOS_RETORNO'/)
  assert.match(source, /EXPECTED_DEMONSTRATIVE_TYPES\.has\(expectedType\)/)
})

test('auto conciliação recebe o tipo esperado do request', () => {
  const helper = read('supabase/functions/_shared/tissAutoConciliation.ts')
  const worker = read('supabase/functions/tiss-sync-worker/index.ts')
  assert.match(helper, /normalizeTissReturnXml\(xml, expectedType \? \{ type: expectedType \} : \{\}\)/)
  assert.match(worker, /safeAutoConciliation\(admin, convenio, scopedConfig, text, request\.expectedType\)/)
})

test('consulta automática de recurso fica restrita às conciliações do convênio', () => {
  const worker = read('supabase/functions/tiss-sync-worker/index.ts')
  const section = worker.slice(worker.indexOf('async function syncResources'), worker.indexOf('async function runConfig'))
  assert.match(section, /conciliacoes!inner/)
  assert.match(section, /\.eq\('conciliacoes\.convenio_id', convenio\.id\)/)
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
  assert.match(worker, /scopedForce/)
  assert.match(worker, /if \(scopedForce\)[\s\S]*configQuery = configQuery\.in\('convenio_id', requestedConvenios\)/)
  assert.match(worker, /else \{[\s\S]*\.eq\('ativo', true\)\.eq\('sincronizacao_automatica', true\)/)
  assert.match(worker, /requestedTypes/)
  assert.match(worker, /requestedPaymentType/)
  assert.match(worker, /resolveSharedIntegrationCredentials/)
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
  assert.match(credentials, /Campos cadastrados diretamente na integração sempre têm/)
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
