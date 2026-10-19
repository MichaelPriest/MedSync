import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

const migration = await readFile(new URL('../supabase/migrations/20260913001500_preserve_payment_prediction_on_tiss_return.sql', import.meta.url), 'utf8')

test('retorno TISS preserva data_pagamento como previsão na conciliação', () => {
  assert.match(migration, /preserve_conciliacao_payment_prediction_on_tiss/i)
  assert.match(migration, /new\.data_pagamento := old\.data_pagamento/i)
  assert.match(migration, /ultimo_demonstrativo_pagamento_tiss/i)
  assert.match(migration, /historico_pagamentos/i)
})

test('retorno TISS preserva data_pagamento como previsão na guia', () => {
  assert.match(migration, /preserve_guia_payment_prediction_on_tiss/i)
  assert.match(migration, /ultimo_pagamento_tiss_mensagem_id/i)
  assert.match(migration, /pagamento_tiss_atualizado_em/i)
  assert.match(migration, /before update of data_pagamento, data_pagamento_realizada, historico_pagamentos, metadata on public\.guias_tiss/i)
})
