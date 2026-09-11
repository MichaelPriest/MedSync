import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const migrationUrl = new URL('../supabase/migrations/20260911033000_guard_tiss_payment_evidence.sql', import.meta.url)
const migration = await readFile(migrationUrl, 'utf8')

test('guard protege pagamento agregado e pagamento por guia', () => {
  assert.match(migration, /before update of valor_pago, data_pagamento_realizada on public\.conciliacoes/i)
  assert.match(migration, /before update of valor_pago_guia, data_pagamento, data_pagamento_realizada on public\.guias_tiss/i)
})

test('guard exige evidência persistida de demonstrativo', () => {
  assert.match(migration, /historico_pagamentos/i)
  assert.match(migration, /demonstrativos_pagamento/i)
  assert.match(migration, /demonstrativo_pagamento/i)
  assert.match(migration, /ultimo_pagamento_tiss_mensagem_id/i)
  assert.match(migration, /Pagamento só pode ser alterado por demonstrativo de pagamento TISS\./i)
  assert.match(migration, /Pagamento da guia só pode ser alterado por demonstrativo de pagamento TISS\./i)
})

test('fechamento legado não pode fabricar data real de pagamento', () => {
  assert.match(migration, /new\.data_pagamento_realizada := old\.data_pagamento_realizada/i)
  assert.match(migration, /new\.status.*conciliada[\s\S]*conciliada_com_glosa/i)
})
