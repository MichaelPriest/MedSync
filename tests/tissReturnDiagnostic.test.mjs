import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('diagnóstico interno de retorno TISS é somente leitura e protegido por sync key', () => {
  const source = read('supabase/functions/tiss-return-diagnostic/index.ts')
  assert.match(source, /verify_tiss_sync_key/)
  assert.match(source, /admin\.storage\.from\(STORAGE_BUCKET\)\.download/)
  assert.match(source, /normalizeTissReturnXml/)
  assert.match(source, /normalizeResourceReturnGroups/)
  assert.match(source, /analises:/)
  assert.match(source, /pagamentos:/)
  assert.match(source, /recursos:/)
  assert.doesNotMatch(source, /\.from\('conciliacoes'\)\.update/)
  assert.doesNotMatch(source, /\.from\('guias_tiss'\)\.(insert|update|delete)/)
  assert.doesNotMatch(source, /\.from\('recursos'\)\.(insert|update|delete)/)
  assert.doesNotMatch(source, /xml_original/)
})

test('runtime publica diagnóstico interno sem JWT público', () => {
  const config = read('supabase/config.toml')
  const workflow = read('.github/workflows/deploy-tiss-runtime.yml')
  assert.match(config, /\[functions\.tiss-return-diagnostic\][\s\S]*verify_jwt = false/)
  assert.match(workflow, /tiss-return-diagnostic\/\*\*/)
  assert.match(workflow, /functions deploy tiss-return-diagnostic[\s\S]*--no-verify-jwt/)
})
