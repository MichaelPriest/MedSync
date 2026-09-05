import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../supabase/functions/integracao-orizon/index.ts', import.meta.url), 'utf8')

test('usar_integracao_direta não limpa configuração que já é DIRECT', () => {
  assert.match(source, /if \(!current \|\| !isOrizonProvider\(current\)\)/)
  assert.match(source, /integration_provider: 'DIRECT', unchanged: true/)
})

test('troca de provider usa controle otimista para impedir estado stale', () => {
  assert.match(source, /\.eq\('updated_at', current\.updated_at\)/)
  assert.match(source, /A configuração de integração mudou durante a operação/)
})
