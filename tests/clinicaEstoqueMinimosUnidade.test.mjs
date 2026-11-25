import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261020203023_clinica_estoque_minimos_unidade.sql', import.meta.url), 'utf8')
const service = fs.readFileSync(new URL('../src/services/clinicaComprasEstoqueService.js', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/clinica/ComprasEstoqueClinica.jsx', import.meta.url), 'utf8')

test('mínimos por unidade são isolados por tenant, auditados e escritos somente por RPC', () => {
  assert.match(migration, /create table if not exists public\.clinica_estoque_minimos_unidade/)
  assert.match(migration, /enable row level security/)
  assert.match(migration, /trg_auditoria_clinica_estoque_minimos_unidade/)
  assert.match(migration, /revoke all on public\.clinica_estoque_minimos_unidade from anon, authenticated/)
  assert.match(migration, /grant select on public\.clinica_estoque_minimos_unidade to authenticated/)
  assert.match(migration, /clinica_estoque_definir_minimo_unidade/)
  assert.match(migration, /Somente administrador do grupo pode configurar mínimos por unidade/)
})

test('RPC valida tenant, unidade, produto ativo e mínimo não negativo', () => {
  assert.match(migration, /p\.tenant_id = p_tenant_id and p\.role = 'admin_grupo'/)
  assert.match(migration, /p_estoque_minimo < 0/)
  assert.match(migration, /Unidade inválida para a organização/)
  assert.match(migration, /Produto inválido, inativo ou de outra organização/)
  assert.match(migration, /on conflict \(tenant_id, unidade_id, produto_id\) do update/)
})

test('serviço e interface aplicam o mínimo específico e mantêm fallback ao catálogo', () => {
  assert.match(service, /export async function definirMinimoEstoqueUnidadeClinica/)
  assert.match(service, /supabase\.rpc\('clinica_estoque_definir_minimo_unidade'/)
  assert.match(service, /clinica_estoque_minimos_unidade/)
  assert.match(page, /value: 'minimos', label: 'Mínimos por unidade'/)
  assert.match(page, /minimoEstoque\(r\)/)
  assert.match(page, /minimos\.get\(s\.id\)\?\.estoque_minimo \?\? s\.clinica_estoque_produtos\?\.estoque_minimo/)
  assert.match(page, /grupo\.quantidade \+= Number\(saldo\.quantidade \|\| 0\)/)
  assert.match(page, /Salvar mínimo por unidade/)
})
