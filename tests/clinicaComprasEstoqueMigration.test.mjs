import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const schema = fs.readFileSync(new URL('../supabase/migrations/20261019120000_clinica_compras_estoque_fornecedores.sql', import.meta.url), 'utf8')
const structure = fs.readFileSync(new URL('../supabase/migrations/20261020100000_clinica_estrutura_fisica.sql', import.meta.url), 'utf8')
const workflow = fs.readFileSync(new URL('../supabase/migrations/20261020120000_clinica_compras_fluxo_transacional.sql', import.meta.url), 'utf8')
const transfers = fs.readFileSync(new URL('../supabase/migrations/20261020140000_clinica_estoque_transferencias_transacionais.sql', import.meta.url), 'utf8')

test('recebimento de compra usa a constraint única real de saldo com NULLS NOT DISTINCT', () => {
  assert.match(schema, /unique nulls not distinct \(tenant_id, unidade_id, produto_id, lote, validade\)/)
  assert.match(workflow, /on conflict \(tenant_id,unidade_id,produto_id,lote,validade\)\s+do update/)
  assert.doesNotMatch(workflow, /on conflict \(tenant_id,unidade_id,produto_id,\(coalesce\(lote/)
})

test('tabelas de compras e estoque habilitam RLS e restringem dados por tenant', () => {
  assert.match(schema, /alter table public\.%I enable row level security/)
  assert.match(schema, /p\.tenant_id = %I\.tenant_id/)
  assert.match(structure, /enable row level security/)
  assert.match(structure, /p\.tenant_id=%I\.tenant_id/)
  assert.match(workflow, /p\.tenant_id=clinica_compra_cotacoes\.tenant_id/)
})

test('mutação de compras e transferências passa por RPCs autenticadas', () => {
  for (const fn of [
    'clinica_compras_criar_solicitacao',
    'clinica_compras_transicionar',
    'clinica_compras_registrar_cotacao',
    'clinica_compras_receber',
    'clinica_estoque_criar_transferencia',
    'clinica_estoque_enviar_transferencia',
    'clinica_estoque_receber_transferencia',
  ]) {
    const source = fn.startsWith('clinica_compras_') ? workflow : transfers
    assert.match(source, new RegExp('revoke all on function public\\.' + fn))
    assert.match(source, new RegExp('grant execute on function public\\.' + fn))
  }
  assert.match(workflow, /Quem solicitou a compra não pode aprovar a própria solicitação/)
  assert.match(transfers, /ESTOQUE_INSUFICIENTE/)
})

test('livro de movimentos e auditoria não permitem escrita direta do cliente', () => {
  assert.match(transfers, /revoke insert, update, delete on public\.clinica_estoque_saldos from authenticated/)
  assert.match(transfers, /revoke insert, update, delete on public\.clinica_estoque_movimentos from authenticated/)
  assert.match(schema, /revoke all on table public\.clinica_financeiro_auditoria from anon, authenticated/)
  assert.match(schema, /create trigger trg_auditoria_%I after insert or update or delete/)
})
