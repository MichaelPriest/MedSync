import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261020240000_clinica_indices_fk_policies.sql', import.meta.url), 'utf8')

test('migration adds indexes for foreign keys in clinic purchasing, stock, audit and physical structure', () => {
  for (const index of [
    'clinica_compras_fornecedor_id_idx',
    'clinica_compras_alcadas_usuario_id_idx',
    'clinica_estoque_ajustes_produto_id_idx',
    'clinica_estoque_minimos_unidade_produto_id_idx',
    'clinica_estoque_movimentos_produto_id_idx',
    'clinica_estoque_saldos_produto_id_idx',
    'clinica_estoque_transferencia_itens_transferencia_id_idx',
    'clinica_estoque_transferencias_tenant_id_idx',
    'clinica_financeiro_auditoria_ator_id_idx',
    'clinica_salas_andar_id_idx',
    'clinica_agenda_sala_id_idx',
  ]) assert.ok(migration.includes(index), `índice ${index} deve existir`)
  assert.match(migration, /create index if not exists/)
})

test('políticas da estrutura física mantêm isolamento por tenant e otimizam auth.uid()', () => {
  assert.match(migration, /array\['clinica_predios','clinica_andares','clinica_setores_fisicos','clinica_salas'\]/)
  assert.match(migration, /v_table \|\| '_select_tenant'/)
  assert.match(migration, /v_table \|\| '_insert_tenant'/)
  assert.match(migration, /v_table \|\| '_update_tenant'/)
  assert.match(migration, /v_table \|\| '_delete_tenant'/)
  assert.match(migration, /p\.id = \(select auth\.uid\(\)\)/)
  assert.match(migration, /p\.tenant_id = %I\.tenant_id/)
  assert.match(migration, /for update to authenticated using/)
  assert.match(migration, /for delete to authenticated using/)
})

test('migration é aditiva e não altera saldos, compras ou receitas TISS', () => {
  assert.match(migration, /begin;/)
  assert.match(migration, /commit;/)
  assert.doesNotMatch(migration, /update public\.clinica_estoque_saldos/)
  assert.doesNotMatch(migration, /insert into public\.clinica_financeiro_titulos/)
  assert.doesNotMatch(migration, /insert into public\.conciliacoes/)
})
