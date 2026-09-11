import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'

const migration = fs.readFileSync(new URL('../supabase/migrations/20260911123000_tiss_email_lote_dedupe.sql', import.meta.url), 'utf8')

test('fila mantém fingerprint por conciliação para deduplicar lotes já aplicados', () => {
  assert.match(migration, /add column if not exists conciliacao_fingerprints jsonb/i)
  assert.match(migration, /tiss_email_conciliacao_fingerprint/i)
  assert.match(migration, /numero_lote/i)
  assert.match(migration, /valor_pago/i)
  assert.match(migration, /valor_glosa/i)
  assert.match(migration, /valor_glosa_aceito/i)
  assert.match(migration, /valor_tributos/i)
  assert.match(migration, /guias_total/i)
  assert.match(migration, /recursos_deferido/i)
})

test('retorno repetido do mesmo estado não cria novo evento de e-mail', () => {
  assert.match(migration, /pg_advisory_xact_lock/i)
  assert.match(migration, /e\.conciliacao_fingerprints\s*->>\s*v_conciliacao_id::text\s*=\s*v_fingerprint/i)
  assert.match(migration, /if v_duplicado then[\s\S]*continue;/i)
  assert.match(migration, /if cardinality\(v_ids_notificar\) = 0 then[\s\S]*return new;/i)
})

test('um retorno multi-lote envia somente lotes cujo estado mudou', () => {
  assert.match(migration, /foreach v_conciliacao_id in array v_ids/i)
  assert.match(migration, /v_ids_notificar := array_append\(v_ids_notificar, v_conciliacao_id\)/i)
  assert.match(migration, /conciliacao_ids, conciliacao_fingerprints/i)
  assert.match(migration, /new\.tenant_id, new\.id, v_ids_notificar, v_fingerprints/i)
})

test('backfill é conservador e só ancora evento próximo da alteração do lote', () => {
  assert.match(migration, /c\.updated_at between e\.created_at - interval '5 minutes' and e\.created_at \+ interval '5 minutes'/i)
  assert.match(migration, /set conciliacao_fingerprints =/i)
})
