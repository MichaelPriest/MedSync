import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const sql = readFileSync(
  new URL('../supabase/migrations/20261030180000_recurso_instancias_replica_treplica.sql', import.meta.url),
  'utf8',
)
const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')

test('migração estabelece limite de 3 instâncias e exclusividade por recurso', () => {
  assert.match(sql, /instancia in \(2, 3\)/)
  assert.match(sql, /unique \(tenant_id, recurso_original_id, instancia\)/)
  assert.match(sql, /Tréplica exige réplica vinculada e indeferida/)
  assert.match(sql, /Valor contestado excede o saldo indeferido disponível/)
})
test('migração exige RLS e auditoria sem escrita direta em eventos', () => {
  assert.match(sql, /alter table public\.recurso_instancias enable row level security/)
  assert.match(sql, /alter table public\.recurso_instancia_eventos enable row level security/)
  assert.match(sql, /revoke all on public\.recurso_instancia_eventos from anon, authenticated/)
  assert.match(sql, /and p\.role in \('admin_grupo','admin'\)/)
  assert.match(sql, /create trigger auditar_recurso_instancia/)
})
test('rotas de conciliação e clínica exigem funcionalidades habilitadas', () => {
  assert.match(app, /path="\/conciliacao\/recursos\/instancias" element=\{<ProtectedRoute feature="conciliacoes">/)
  assert.match(app, /path="\/clinica\/recursos\/instancias" element=\{<ProtectedRoute feature="clinica_faturamento_tiss">/)
})
