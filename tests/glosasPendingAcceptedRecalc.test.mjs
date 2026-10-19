import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(
  new URL('../supabase/migrations/20261006194000_skip_pending_glosa_accepted_recalc.sql', import.meta.url),
  'utf8',
)

test('glosa pendente não recalcula valor aceito da conciliação', () => {
  assert.match(migration, /v_new_relevante := v_status_new in \('aceito', 'aceita', 'deferida'\)/)
  assert.match(migration, /if not v_new_relevante then\s+return new;/)
})

test('delete de glosa pendente também evita recálculo desnecessário', () => {
  assert.match(migration, /v_old_relevante := v_status_old in \('aceito', 'aceita', 'deferida'\)/)
  assert.match(migration, /if not v_old_relevante then\s+return old;/)
})

test('mudanças relevantes continuam recalculando glosas aceitas', () => {
  assert.match(migration, /new\.status is distinct from old\.status/)
  assert.match(migration, /new\.valor_aceito is distinct from old\.valor_aceito/)
  assert.match(migration, /perform public\.recalcular_valor_aceito_glosas\(new\.conciliacao_id\)/)
})
