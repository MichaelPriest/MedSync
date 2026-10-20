import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261019120000_clinica_compras_estoque_fornecedores.sql', import.meta.url), 'utf8')
const plan = fs.readFileSync(new URL('../docs/PLANO_FINANCEIRO_COMPRAS_ESTOQUE_CLINICA.md', import.meta.url), 'utf8')

test('módulo de compras e estoque é aditivo e mantém isolamento por tenant', () => {
  for (const table of ['clinica_fornecedores','clinica_estoque_produtos','clinica_estoque_saldos','clinica_compras','clinica_compra_itens','clinica_estoque_movimentos','clinica_estoque_transferencias','clinica_estoque_transferencia_itens']) {
    assert.match(migration, new RegExp('create table if not exists public\\.' + table))
    assert.ok(migration.includes("'" + table + "'"), `tabela ${table} deve entrar na configuração RLS`)
  }
  assert.match(migration, /t \|\| '_select_tenant'/)
  assert.match(migration, /enable row level security/)
  assert.match(migration, /public\.profiles p/)
  assert.match(migration, /unique nulls not distinct \(tenant_id, unidade_id, produto_id, lote, validade\)/)
})

test('receitas de convênio seguem fonte oficial e não são duplicadas', () => {
  assert.match(migration, /conciliacoes\/guias_tiss\/glosas\/recursos/)
  assert.match(migration, /financeiro_titulo_id/)
  assert.doesNotMatch(migration, /insert into public\.clinica_financeiro_titulos[\s\S]{0,300}faturamento_convenio/)
})

test('auditoria registra operações e estado anterior/novo', () => {
  assert.match(migration, /clinica_financeiro_auditoria/)
  assert.match(migration, /antes jsonb/)
  assert.match(migration, /depois jsonb/)
  assert.match(migration, /auth\.uid\(\)/)
  assert.match(migration, /v_old := v_old - 'dados_pagamento'/)
  assert.match(migration, /v_new := v_new - 'dados_pagamento'/)
})

test('plano exige operações transacionais antes de ativar recebimento e transferência', () => {
  assert.match(plan, /RPCs transacionais/)
  assert.match(plan, /saldo negativo/)
  assert.match(plan, /tenant_id/)
})
