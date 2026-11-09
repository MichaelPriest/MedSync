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

const storage = readFileSync(
  new URL('../supabase/migrations/20261030190000_recurso_instancias_documentos_privados.sql', import.meta.url),
  'utf8',
)
const regras = readFileSync(new URL('../src/pages/app/RegrasRecursoInstancias.jsx', import.meta.url), 'utf8')

test('protocolização exige autorização contratual, ciência e vencimento', () => {
  assert.match(sql, /create table if not exists public\.recurso_instancia_regras/)
  assert.match(sql, /prazo_dias integer not null/)
  assert.match(sql, /and cfg\.instancia = new\.instancia/)
  assert.match(sql, /order by \(cfg\.unidade_id is not null\) desc/)
  assert.match(sql, /new\.prazo_limite := new\.data_ciencia \+ v_regra\.prazo_dias/)
  assert.match(sql, /new\.data_protocolo > new\.prazo_limite/)
  assert.match(sql, /if not found or not coalesce\(v_regra\.permitido,false\)/)
  assert.match(sql, /new\.data_ciencia := null/)
  assert.match(regras, /Operadora autoriza esta instância/)
})

test('dossiê em bucket privado com isolamento por tenant e sem escrita substitutiva', () => {
  assert.match(storage, /'recurso-instancias'[\s\S]*?false/)
  assert.match(storage, /10485760/)
  assert.match(storage, /create policy recurso_instancias_documentos_select/)
  assert.match(storage, /create policy recurso_instancias_documentos_insert/)
  assert.match(storage, /i\.tenant_id::text = \(storage\.foldername\(name\)\)\[1\]/)
  assert.doesNotMatch(storage, /for (update|delete) to authenticated/i)
})

test('rotas de regras exigem perfil de administrador', () => {
  assert.match(app, /path="\/conciliacao\/recursos\/regras" element=\{<ProtectedRoute feature="conciliacoes" requiredRoles=\{ADMIN_ROLES\}>/)
  assert.match(app, /path="\/clinica\/recursos\/regras" element=\{<ProtectedRoute feature="clinica_faturamento_tiss" requiredRoles=\{ADMIN_ROLES\}>/)
})
