import assert from 'node:assert/strict'
import fs from 'node:fs'

const service = fs.readFileSync(new URL('../src/services/conciliacaoBancariaService.js', import.meta.url), 'utf8')
const migration = fs.readFileSync(new URL('../supabase/migrations/20260913224500_bank_reconciliation_foundation.sql', import.meta.url), 'utf8')

assert.match(service, /bank_imports/)
assert.match(service, /bank_movements/)
assert.match(service, /bank_match_decisions/)
assert.match(service, /confirmado_vinculo/)
assert.doesNotMatch(service, /from\(['"]conciliacoes['"]\).*update/s)
assert.doesNotMatch(service, /valor_pago\s*:/)
assert.doesNotMatch(service, /data_pagamento_realizada\s*:/)
assert.doesNotMatch(service, /historico_pagamentos\s*:/)

assert.match(migration, /enable row level security/i)
assert.match(migration, /profiles p/)
assert.match(migration, /auth\.uid\(\)/)
assert.match(migration, /Confirmar vinculo NAO confirma pagamento/i)
assert.doesNotMatch(migration, /update\s+public\.conciliacoes/i)

console.log('bankPersistenceSafety tests passed')
