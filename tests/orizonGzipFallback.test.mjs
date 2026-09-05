import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../supabase/functions/_shared/tissTransport.ts', import.meta.url), 'utf8')

test('fallback sem gzip fica restrito a status Orizon 4.02 homolog', () => {
  assert.match(source, /String\(config\?\.versao_padrao \|\| ''\) !== '4\.02\.00'/)
  assert.match(source, /integration_environment \|\| ''\)\.toUpperCase\(\) !== 'HOMOLOG'/)
  assert.match(source, /tissSolicitacaoStatusProtocolo/)
  assert.match(source, /hexadecimal value 0x1f/)
  assert.match(source, /buildInit\(false\)/)
})

test('gzip continua sendo o transporte padrão Orizon', () => {
  assert.match(source, /gzip: options\.gzip \?\? orizonRequiresGzip\(config\)/)
  assert.match(source, /Content-Encoding'\] = 'gzip'/)
})
