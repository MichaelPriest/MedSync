import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const migration = fs.readFileSync(path.join(root, 'supabase/migrations/20260910225500_orizon_provider_identity_registry.sql'), 'utf8')

test('cadastro Orizon mantém a matriz de identidade confirmada', () => {
  for (const ans of ['421715', '005711', '333689', '359661']) assert.match(migration, new RegExp(`'${ans}'`))
  assert.match(migration, /'20384928000124'/)
  assert.match(migration, /'975249'/)
  assert.match(migration, /'56509'/)
  assert.match(migration, /registro_ans in \('333689', '359661'\) then '20384928000124'/)
  assert.match(migration, /registro_ans in \('421715', '005711'\) then null/)
})

test('migração Orizon não ativa sincronização nem altera financeiro', () => {
  assert.doesNotMatch(migration, /\bativo\s*=/i)
  assert.doesNotMatch(migration, /\bsincronizacao_automatica\s*=/i)
  assert.doesNotMatch(migration, /\bconciliacoes\b/i)
  assert.doesNotMatch(migration, /\bpagamentos?\b/i)
  assert.doesNotMatch(migration, /\bglosas?\b/i)
})
