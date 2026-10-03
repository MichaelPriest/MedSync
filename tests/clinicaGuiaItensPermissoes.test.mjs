import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(
  new URL('../supabase/migrations/20261002170000_clinica_regularizar_item_guia_rpc_segura.sql', import.meta.url),
  'utf8'
)

test('regularização de item usa wrapper security definer com validação de tenant', () => {
  assert.match(migration, /security definer/i)
  assert.match(migration, /USUARIO_SEM_ACESSO_A_ORGANIZACAO/)
  assert.match(migration, /p\.tenant_id = p_tenant_id/)
  assert.match(migration, /clinica_regularizar_item_guia_autorizacao_impl/)
})

test('implementação interna não fica executável pelo authenticated', () => {
  assert.match(
    migration,
    /revoke all on function public\.clinica_regularizar_item_guia_autorizacao_impl\([\s\S]*?from public, anon, authenticated/
  )
})

test('frontend continua sem INSERT UPDATE direto em clinica_guia_itens', () => {
  assert.match(migration, /revoke insert, update on table public\.clinica_guia_itens from authenticated/)
  assert.doesNotMatch(migration, /grant\s+(?:insert|update)[\s\S]*clinica_guia_itens/i)
})

test('authenticated executa apenas o wrapper público', () => {
  assert.match(
    migration,
    /grant execute on function public\.clinica_regularizar_item_guia_autorizacao\([\s\S]*?to authenticated/
  )
})
