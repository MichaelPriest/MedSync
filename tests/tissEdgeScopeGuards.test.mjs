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
  const section = worker.slice(worker.indexOf('async function syncResources'), worker.indexOf('async function syncPayments'))
  assert.match(section, /\.eq\('convenio_id', convenio\.id\)/)
  assert.match(section, /\.in\('conciliacao_id', conciliacaoIds\)/)
  assert.doesNotMatch(section, /const conciliacaoIds = \[\.\.\.new Set\(\(resources \|\| \[\]\)/)
})

test('processador reaproveita tipo esperado de mensagens genéricas antigas', () => {
  const source = read('supabase/functions/processar-tiss-retorno/index.ts')
  assert.match(source, /queueMetadata\.tipo_esperado/)
  assert.match(source, /supportedTypes\.includes\(expectedType\)/)
  assert.match(source, /type: queueType/)
})
