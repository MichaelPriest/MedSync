import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../supabase/functions/_shared/tissTransport.ts', import.meta.url), 'utf8')

test('fallback sem gzip fica restrito a status Orizon 4.02/4.03 em qualquer ambiente', () => {
  assert.match(source, /\['4\.02\.00', '4\.03\.00'\]\.includes\(String\(config\?\.versao_padrao \|\| ''\)\)/)
  assert.doesNotMatch(source, /integration_environment \|\| ''\)\.toUpperCase\(\) !== 'HOMOLOG'/)
  assert.match(source, /tissSolicitacaoStatusProtocolo/)
  assert.match(source, /hexadecimal value 0x1f/)
  assert.match(source, /buildInit\(false\)/)
})

test('gzip continua sendo o transporte padrão Orizon', () => {
  assert.match(source, /gzip: options\.gzip \?\? orizonRequiresGzip\(config\)/)
  assert.match(source, /Content-Encoding'\] = 'gzip'/)
})
