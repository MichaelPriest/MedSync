import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261210120000_clinica_gestao_autorizacoes_paciente.sql', import.meta.url), 'utf8')
const tissManager = fs.readFileSync(new URL('../src/components/clinica/ClinicPatientTissAuthorizationManager.jsx', import.meta.url), 'utf8')
const previaManager = fs.readFileSync(new URL('../src/components/clinica/ClinicPatientPriorAuth.jsx', import.meta.url), 'utf8')
const sections = fs.readFileSync(new URL('../src/components/clinica/ClinicPatientSections.jsx', import.meta.url), 'utf8')

test('RPC de gestão TISS exige administrador ativo do tenant e bloqueia movimentações', () => {
  assert.match(migration, /security definer/i)
  assert.match(migration, /p\.tenant_id=p_tenant_id/)
  assert.match(migration, /AUTORIZACAO_COM_MOVIMENTACAO_NAO_PODE_CANCELAR/)
  assert.match(migration, /clinica_reservas_autorizacao_sessao/)
  assert.match(migration, /AUTORIZACAO_POSSUI_VINCULOS_NAO_PODE_EXCLUIR/)
})

test('exclusão de autorização prévia é limitada a rascunho sem versões ou vínculos', () => {
  assert.match(migration, /clinica_excluir_rascunho_autorizacao_previa/)
  assert.match(migration, /SOMENTE_RASCUNHO_SEM_VINCULOS_PODE_SER_EXCLUIDO/)
  assert.match(migration, /previa_excluida/)
})

test('interface TISS expõe atualização, cancelamento, exclusão segura e histórico', () => {
  assert.match(tissManager, /p_acao:'atualizar'/)
  assert.match(tissManager, /action\(a,'cancelar'\)/)
  assert.match(tissManager, /action\(a,'excluir'\)/)
  assert.match(tissManager, /Histórico de alterações/)
  assert.match(sections, /ClinicPatientTissAuthorizationManager/)
})

test('interface de autorizações prévias permite cancelar com justificativa e excluir somente rascunho', () => {
  assert.match(previaManager, /Justificativa obrigatória para cancelar/)
  assert.match(previaManager, /clinica_excluir_rascunho_autorizacao_previa/)
  assert.match(previaManager, /Excluir rascunho/)
})
