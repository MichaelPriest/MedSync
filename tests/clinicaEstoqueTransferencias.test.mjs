import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261020195025_clinica_estoque_transferencias_transacionais.sql', import.meta.url), 'utf8')

test('transferência entre unidades exige tenant válido e unidades distintas da mesma organização', () => {
  assert.match(migration, /p.tenant_id=p_tenant_id/)
  assert.match(migration, /p_origem_unidade_id=p_destino_unidade_id/)
  assert.match(migration, /u.id=p_origem_unidade_id and u.tenant_id=p_tenant_id/)
  assert.match(migration, /u.id=p_destino_unidade_id and u.tenant_id=p_tenant_id/)
  assert.match(migration, /Produto inválido, inativo ou de outra organização/)
  assert.match(migration, /Informe o lote para este produto/)
  assert.match(migration, /Informe a validade para este produto/)
})

test('envio debita origem atomicamente e bloqueia saldo insuficiente', () => {
  assert.match(migration, /clinica_estoque_enviar_transferencia/)
  assert.match(migration, /for update of t/)
  assert.match(migration, /for update;/)
  assert.match(migration, /ESTOQUE_INSUFICIENTE/)
  assert.match(migration, /set quantidade=quantidade-v_i.quantidade/)
  assert.match(migration, /'transferencia_saida'/)
  assert.match(migration, /status='em_transito'/)
})

test('recebimento credita destino e registra movimento rastreável uma única vez por status', () => {
  assert.match(migration, /clinica_estoque_receber_transferencia/)
  assert.match(migration, /if v_t.status <> 'em_transito'/)
  assert.match(migration, /set quantidade=quantidade\+v_i.quantidade/)
  assert.match(migration, /'transferencia_entrada'/)
  assert.match(migration, /origem_tipo,origem_id/)
  assert.match(migration, /status='recebida'/)
})

test('cliente não altera transferências, saldos ou livro de movimentos diretamente', () => {
  assert.match(migration, /revoke insert, update, delete on public.clinica_estoque_saldos from authenticated/)
  assert.match(migration, /revoke insert, update, delete on public.clinica_estoque_movimentos from authenticated/)
  assert.match(migration, /revoke insert, update, delete on public.clinica_estoque_transferencias from authenticated/)
  assert.match(migration, /revoke insert, update, delete on public.clinica_estoque_transferencia_itens from authenticated/)
  for (const fn of [
    'clinica_estoque_criar_transferencia',
    'clinica_estoque_enviar_transferencia',
    'clinica_estoque_receber_transferencia',
  ]) {
    assert.match(migration, new RegExp('grant execute on function public\\.' + fn))
  }
  assert.doesNotMatch(migration, /insert into public\.clinica_financeiro_titulos/)
  assert.doesNotMatch(migration, /insert into public\.conciliacoes/)
})
