import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../supabase/functions/_shared/tiss.ts', import.meta.url), 'utf8')

test('TISS 4.x usa ct_contratadoDados sem nomeContratado', () => {
  assert.match(source, /if \(version\.startsWith\('3\.'\)\)[\s\S]*nomeContratado/)
  assert.match(source, /return \{\s*xml: `<tiss:dadosPrestador>\$\{identityXml\}<\/tiss:dadosPrestador>`/)
})

test('TISS 4.x usa cnpjContratado no corpo quando não há código', () => {
  assert.match(source, /version\.startsWith\('3\.'\)[\s\S]*<tiss:CNPJ>[\s\S]*<tiss:cnpjContratado>/)
})
