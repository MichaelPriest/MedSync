import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8')
const service = read('src/services/clinicaTissRuntimeService.js')
const rpc = read('supabase/migrations/20261230174013_clinica_retornos_xml_lote_indexavel.sql')
const policy = read('supabase/migrations/20261230174117_tiss_mensagens_rls_tenant_initplan.sql')

test('histórico TISS usa RPC com identidade de lote e tenant, sem consulta JSON parametrizada na API', () => {
  const trecho = service.slice(service.indexOf('export async function listarArquivosHistoricoLoteClinica'), service.indexOf('export async function listarGuiasVinculadasLoteClinica'))
  assert.match(trecho, /supabase\.rpc\('listar_retornos_xml_lote_clinica',\s*\{\s*p_tenant_id: tenantId, p_lote_id: loteId/)
  assert.doesNotMatch(trecho, /\.eq\('metadata->>clinica_lote_id'/)
  assert.match(trecho, /if \(mensagensError\) throw clinicRuntimeError/)
  assert.match(trecho, /retornos: mensagens \|\| \[\]/)
})

test('RPC é somente leitura, invoker, autenticada e valida a unidade do lote', () => {
  assert.match(rpc, /security invoker/i)
  assert.doesNotMatch(rpc, /security definer/i)
  assert.match(rpc, /m\.tenant_id = p_tenant_id/)
  assert.match(rpc, /m\.metadata ->> 'clinica_lote_id' = p_lote_id::text/)
  assert.match(rpc, /m\.storage_path is not null/)
  assert.match(rpc, /check_tenant_access\(p_tenant_id\)/)
  assert.match(rpc, /l\.id = p_lote_id and l\.tenant_id = p_tenant_id/)
  assert.match(rpc, /usuario_tem_acesso_unidade\(l\.unidade_id\)/)
  assert.match(rpc, /from public, anon, service_role;/)
  assert.match(rpc, /to authenticated;/)
})

test('RLS mantém a regra de tenant sem reexecutar a busca de perfil para cada registro', () => {
  assert.match(policy, /alter policy tiss_mensagens_select_tenant on public\.tiss_mensagens_recebidas/)
  assert.match(policy, /\(select auth\.uid\(\)\) is not null/)
  assert.match(policy, /tenant_id is not null/)
  assert.match(policy, /tenant_id = \(select public\.get_current_tenant_id\(\)\)/)
  assert.doesNotMatch(policy, /disable row level security|statement_timeout\s*=/i)
})
