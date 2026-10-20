import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261020210000_clinica_estoque_ajustes_transacionais.sql', import.meta.url), 'utf8')
const service = fs.readFileSync(new URL('../src/services/clinicaComprasEstoqueService.js', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/clinica/ComprasEstoqueClinica.jsx', import.meta.url), 'utf8')

test('ajuste de estoque é uma entidade auditada, isolada por tenant e somente leitura direta', () => {
  assert.match(migration, /create table if not exists public\.clinica_estoque_ajustes/)
  assert.match(migration, /enable row level security/)
  assert.match(migration, /clinica_estoque_ajustes_select_tenant/)
  assert.match(migration, /revoke all on public\.clinica_estoque_ajustes from anon, authenticated/)
  assert.match(migration, /grant select on public\.clinica_estoque_ajustes to authenticated/)
  assert.match(migration, /trg_auditoria_clinica_estoque_ajustes/)
})

test('RPC valida tenant, unidade, produto, quantidade, motivo, lote e validade', () => {
  assert.match(migration, /clinica_estoque_ajustar_saldo/)
  assert.match(migration, /p\.tenant_id = p_tenant_id and coalesce\(p\.status,'ativo'\) = 'ativo'/)
  assert.match(migration, /Unidade inválida para a organização/)
  assert.match(migration, /Produto inválido, inativo ou de outra organização/)
  assert.match(migration, /A quantidade do ajuste deve ser positiva/)
  assert.match(migration, /Informe o motivo do ajuste/)
  assert.match(migration, /Informe o lote para este produto/)
  assert.match(migration, /Informe a validade para este produto/)
  assert.match(migration, /ESTOQUE_INSUFICIENTE/)
})

test('ajuste atualiza saldo e movimento na mesma transação e recalcula custo médio', () => {
  assert.match(migration, /pg_advisory_xact_lock/)
  assert.match(migration, /for update;/)
  assert.match(migration, /clinica_estoque_saldos/)
  assert.match(migration, /clinica_estoque_movimentos/)
  assert.match(migration, /'ajuste_manual'/)
  assert.match(migration, /set custo_medio = v_custo_medio_atualizado/)
  assert.match(migration, /commit;/)
})

test('interface usa a RPC para ajustes e lista histórico sem escrita direta', () => {
  assert.match(service, /export async function ajustarEstoqueClinica/)
  assert.match(service, /supabase\.rpc\('clinica_estoque_ajustar_saldo'/)
  assert.doesNotMatch(service, /from\(['"]clinica_estoque_saldos['"]\)\.update/)
  assert.match(page, /value: 'ajustes', label: 'Ajustes'/)
  assert.match(page, /Registrar ajuste auditado/)
  assert.match(page, /dados\?\.ajustes/)
  assert.match(page, /Motivo \/ justificativa/)
})
