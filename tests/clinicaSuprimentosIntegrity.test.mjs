import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261019121500_clinica_suprimentos_integridade.sql', import.meta.url), 'utf8')

test('suprimentos valida referências cruzadas de tenant e unidade', () => {
  assert.match(migration, /clinica_suprimentos_validar_referencias/)
  assert.match(migration, /Unidade não pertence à organização ativa/)
  assert.match(migration, /Fornecedor não pertence à organização ativa/)
  assert.match(migration, /Compra não pertence à organização ativa/)
  assert.match(migration, /Transferência não pertence à organização ativa/)
})

test('saldo e movimentos não podem ser alterados diretamente pelo cliente', () => {
  for (const table of ['clinica_estoque_saldos','clinica_estoque_movimentos','clinica_estoque_transferencias','clinica_estoque_transferencia_itens']) {
    assert.match(migration, new RegExp('revoke insert, update, delete on table public\\.' + table))
    assert.match(migration, new RegExp('grant select on table public\\.' + table))
  }
})

test('chave do saldo trata lote e validade nulos como a mesma posição', () => {
  assert.match(migration, /coalesce\(lote, ''\)/)
  assert.match(migration, /coalesce\(validade, date '0001-01-01'\)/)
})
