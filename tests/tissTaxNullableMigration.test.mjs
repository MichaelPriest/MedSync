import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const migration = fs.readFileSync(new URL('../supabase/migrations/20260913003500_tiss_tax_nullable_semantics.sql', import.meta.url), 'utf8')

const detailedColumns = ['valor_irrf', 'valor_iss', 'valor_inss', 'valor_pis', 'valor_cofins', 'valor_csll']

test('migration mantém ausência tributária como NULL em conciliações e guias', () => {
  for (const table of ['public.conciliacoes', 'public.guias_tiss']) {
    assert.match(migration, new RegExp(`alter table ${table.replace('.', '\\.')}`))
  }

  for (const column of detailedColumns) {
    assert.match(migration, new RegExp(`alter column ${column} drop not null`))
    assert.match(migration, new RegExp(`alter column ${column} drop default`))
  }
})

test('valor_tributos deixa de ganhar zero sintético por default', () => {
  const matches = migration.match(/alter column valor_tributos drop default/g) || []
  assert.equal(matches.length, 2)
  assert.doesNotMatch(migration, /update\s+public\.(conciliacoes|guias_tiss)/i)
})
