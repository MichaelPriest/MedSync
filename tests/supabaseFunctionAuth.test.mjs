import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const config = fs.readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8')

function parseTomlSections(source) {
  const sections = new Map()
  let current = ''

  for (const rawLine of source.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+#.*$/, '').trim()
    if (!line) continue

    const section = line.match(/^\[([^\]]+)\]$/)
    if (section) {
      current = section[1]
      if (!sections.has(current)) sections.set(current, {})
      continue
    }

    const setting = line.match(/^([A-Za-z0-9_.-]+)\s*=\s*(.+)$/)
    if (!setting || !current) continue
    sections.get(current)[setting[1]] = setting[2].trim()
  }

  return sections
}

const sections = parseTomlSections(config)
const auth = (name) => sections.get(`functions.${name}`)?.verify_jwt

test('não existe default global verify_jwt=false para Edge Functions', () => {
  assert.notEqual(sections.get('functions')?.verify_jwt, 'false')
})

test('APIs TISS de usuário permanecem protegidas por JWT', () => {
  for (const name of ['integracao-convenio', 'integracao-tiss', 'integracao-orizon', 'processar-tiss-retorno', 'tiss-conciliation-prefill']) {
    assert.equal(auth(name), 'true', `${name} deve manter verify_jwt=true`)
  }
})

test('funções TISS internas sem JWT exigem autenticação própria', () => {
  assert.equal(auth('tiss-sync-worker'), 'false')
  assert.equal(auth('tiss-orizon-smoke'), 'false')

  const worker = fs.readFileSync(new URL('../supabase/functions/tiss-sync-worker/index.ts', import.meta.url), 'utf8')
  const smoke = fs.readFileSync(new URL('../supabase/functions/tiss-orizon-smoke/index.ts', import.meta.url), 'utf8')
  assert.match(worker, /verify_tiss_sync_key/)
  assert.match(smoke, /verify_tiss_sync_key/)
})

test('piloto de arquivo TISS exige autenticação interna e mantém originais', () => {
  assert.equal(auth('tiss-archive-pilot'), 'false')
  const source = fs.readFileSync(new URL('../supabase/functions/tiss-archive-pilot/index.ts', import.meta.url), 'utf8')
  assert.match(source, /verify_tiss_sync_key/)
  assert.match(source, /createBucket\(BUCKET,\{public:false/)
  assert.match(source, /await checkStored\(admin,row\)/)
  assert.doesNotMatch(source, /\.delete\(|\.remove\(|\.update\(/)
})
