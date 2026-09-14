import assert from 'node:assert/strict'
import fs from 'node:fs'

const service = fs.readFileSync(new URL('../src/services/conciliacaoBancariaService.js', import.meta.url), 'utf8')
const migration = fs.readFileSync(new URL('../supabase/migrations/20260913224500_bank_reconciliation_foundation.sql', import.meta.url), 'utf8')
const auditMigration = fs.readFileSync(new URL('../supabase/migrations/20260913225500_bank_match_audit_rpc.sql', import.meta.url), 'utf8')
const importMigration = fs.readFileSync(new URL('../supabase/migrations/20260914001500_bank_import_atomic_rpc.sql', import.meta.url), 'utf8')
const hardeningMigration = fs.readFileSync(new URL('../supabase/migrations/20260914002500_bank_rls_hardening.sql', import.meta.url), 'utf8')

assert.match(service, /register_bank_import/)
assert.match(service, /bank_movements/)
assert.match(service, /bank_match_audit/)
assert.match(service, /register_bank_match_decision/)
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

assert.match(auditMigration, /create table if not exists public\.bank_match_audit/i)
assert.match(auditMigration, /security invoker/i)
assert.match(auditMigration, /register_bank_match_decision/i)
assert.match(auditMigration, /insert into public\.bank_match_audit/i)
assert.doesNotMatch(auditMigration, /update\s+public\.bank_match_audit/i)
assert.doesNotMatch(auditMigration, /delete\s+from\s+public\.bank_match_audit/i)
assert.doesNotMatch(auditMigration, /update\s+public\.conciliacoes/i)

assert.match(importMigration, /register_bank_import/i)
assert.match(importMigration, /security invoker/i)
assert.match(importMigration, /insert into public\.bank_imports/i)
assert.match(importMigration, /insert into public\.bank_movements/i)
assert.match(importMigration, /profiles p/i)
assert.match(importMigration, /auth\.uid\(\)/i)
assert.doesNotMatch(importMigration, /update\s+public\.conciliacoes/i)

assert.match(hardeningMigration, /revoke update, delete on table public\.bank_match_audit from authenticated/i)
assert.match(hardeningMigration, /revoke update, delete on table public\.bank_movements from authenticated/i)
assert.match(hardeningMigration, /revoke delete on table public\.bank_imports from authenticated/i)
assert.match(hardeningMigration, /revoke all on function public\.register_bank_import.*from public, anon/i)
assert.match(hardeningMigration, /grant execute on function public\.register_bank_import.*to authenticated/i)
assert.doesNotMatch(hardeningMigration, /update\s+public\.conciliacoes/i)

console.log('bankPersistenceSafety tests passed')
