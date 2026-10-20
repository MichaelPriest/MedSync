import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261020202152_clinica_compras_alcadas_aprovacao.sql', import.meta.url), 'utf8')
const service = fs.readFileSync(new URL('../src/services/clinicaComprasEstoqueService.js', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/clinica/ComprasEstoqueClinica.jsx', import.meta.url), 'utf8')

test('matriz de alçadas é isolada por tenant e só administradores podem consultá-la ou configurá-la', () => {
  assert.match(migration, /create table if not exists public\.clinica_compras_alcadas/)
  assert.match(migration, /enable row level security/)
  assert.match(migration, /p\.role = 'admin_grupo'/)
  assert.match(migration, /revoke all on public\.clinica_compras_alcadas from anon, authenticated/)
  assert.match(migration, /grant select on public\.clinica_compras_alcadas to authenticated/)
  assert.match(migration, /Somente administrador do grupo pode configurar alçadas/)
  assert.match(migration, /on conflict \(tenant_id, unidade_id, perfil_role, usuario_id\) do update/)
})

test('aprovação de compra exige aprovador distinto e alçada ativa com limite suficiente', () => {
  assert.match(migration, /clinica_compras_validar_alcada/)
  assert.match(migration, /new\.created_by is not distinct from v_uid/)
  assert.match(migration, /new\.aprovado_por is distinct from v_uid/)
  assert.match(migration, /a\.usuario_id = v_uid or \(a\.usuario_id is null and a\.perfil_role = v_role\)/)
  assert.match(migration, /not v_rule\.ativo or not v_rule\.pode_aprovar or v_rule\.limite_valor < coalesce\(new\.total,0\)/)
  assert.match(migration, /ALCADA_APROVACAO_INSUFICIENTE/)
  assert.match(migration, /before update of status on public\.clinica_compras/)
})

test('alçada padrão permite administrador do grupo, mas não libera automaticamente usuários comuns', () => {
  assert.match(migration, /select distinct p\.tenant_id, 'admin_grupo', null::uuid, 999999999\.99/)
  assert.match(migration, /check \(\(perfil_role is not null\) <> \(usuario_id is not null\)\)/)
  assert.match(migration, /limite_valor numeric\(14,2\) not null check \(limite_valor >= 0\)/)
})

test('interface de alçadas é restrita a admin_grupo e salva regras por RPC', () => {
  assert.match(service, /export async function definirAlcadaCompraClinica/)
  assert.match(service, /supabase\.rpc\('clinica_compras_definir_alcada'/)
  assert.match(service, /ALCADA_APROVACAO_INSUFICIENTE/)
  assert.match(service, /ALCADA_APROVACAO_NAO_CONFIGURADA/)
  assert.match(page, /profile\?\.role === 'admin_grupo'/)
  assert.match(page, /value: 'alcadas', label: 'Alçadas'/)
  assert.match(page, /Salvar alçada/)
  assert.match(page, /Limite de aprovação/)
})
