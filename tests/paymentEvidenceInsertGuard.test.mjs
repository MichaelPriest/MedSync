import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migrationUrl = new URL('../supabase/migrations/20260911034500_guard_tiss_payment_evidence_insert.sql', import.meta.url)
const triggerFixUrl = new URL('../supabase/migrations/20260911035500_fix_payment_evidence_insert_triggers.sql', import.meta.url)
const migration = await readFile(migrationUrl, 'utf8')
const triggerFix = await readFile(triggerFixUrl, 'utf8')

test('migration define lógica de INSERT e UPDATE nas funções financeiras', () => {
  assert.match(migration, /if tg_op = 'INSERT' then/i)
  assert.match(migration, /guard_conciliacao_payment_evidence/i)
  assert.match(migration, /guard_guia_tiss_payment_evidence/i)
})

test('triggers de INSERT e UPDATE são separados explicitamente', () => {
  assert.match(triggerFix, /trg_guard_conciliacao_payment_evidence_insert[\s\S]*before insert on public\.conciliacoes/i)
  assert.match(triggerFix, /trg_guard_conciliacao_payment_evidence_update[\s\S]*before update of valor_pago, data_pagamento_realizada on public\.conciliacoes/i)
  assert.match(triggerFix, /trg_guard_guia_tiss_payment_evidence_insert[\s\S]*before insert on public\.guias_tiss/i)
  assert.match(triggerFix, /trg_guard_guia_tiss_payment_evidence_update[\s\S]*before update of valor_pago_guia, data_pagamento, data_pagamento_realizada on public\.guias_tiss/i)
})

test('insert sem demonstrativo é sanitizado sem presumir pagamento', () => {
  assert.match(migration, /new\.valor_pago := 0/i)
  assert.match(migration, /new\.valor_pago_guia := 0/i)
  assert.match(migration, /new\.data_pagamento_realizada := null/i)
  assert.match(migration, /new\.status_conciliacao := 'pendente'/i)
  assert.match(migration, /new\.status := 'processada'/i)
  assert.match(migration, /payment_integrity_guard/i)
})

test('guard preserva valor liberado e exige evidência TISS para pagamento', () => {
  assert.doesNotMatch(migration, /new\.valor_liberado_guia\s*:=/i)
  assert.match(migration, /ultimo_pagamento_tiss_mensagem_id/i)
  assert.match(migration, /historico_demonstrativos/i)
  assert.match(migration, /demonstrativo_pagamento/i)
  assert.match(migration, /historico_pagamentos/i)
})

test('funções usam invoker padrão e search_path fixo', () => {
  assert.match(migration, /language plpgsql\s+set search_path = pg_catalog, public/i)
  assert.doesNotMatch(migration, /security\s+definer/i)
})
