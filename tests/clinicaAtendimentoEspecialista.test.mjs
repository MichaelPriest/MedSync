import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const attendancePage = fs.readFileSync('src/pages/app/clinica/AtendimentosClinica.jsx', 'utf8')
const professionalPage = fs.readFileSync('src/pages/app/clinica/ProfissionaisClinica.jsx', 'utf8')
const runtimeService = fs.readFileSync('src/services/clinicaTissRuntimeService.js', 'utf8')
const migration = fs.readFileSync('supabase/migrations/20261002112500_clinica_profissional_usuario_atendimentos.sql', 'utf8')

test('profissional pode ser vinculado explicitamente a usuario do MedSync', () => {
  assert.match(migration, /auth_user_id uuid references auth\.users\(id\)/)
  assert.match(migration, /clinica_profissionais_tenant_auth_user_uidx/)
  assert.match(professionalPage, /Acesso do especialista ao MedSync/)
  assert.match(professionalPage, /usuarioId/)
  assert.match(runtimeService, /auth_user_id: clean\(profissional\.usuarioId\) \|\| null/)
})

test('especialista logado filtra a consulta de atendimentos pelo proprio profissional', () => {
  assert.match(runtimeService, /obterProfissionalLogadoClinica/)
  assert.match(runtimeService, /listarAtendimentosClinica\(\{ tenantId, unidadeId = null, profissionalId = null \}\)/)
  assert.match(runtimeService, /query = query\.eq\('profissional_id', profissionalId\)/)
  assert.match(attendancePage, /isEspecialistaRestrito/)
  assert.match(attendancePage, /profissionalId: isEspecialistaRestrito \? profissionalLogado\.id/)
  assert.match(attendancePage, /Somente seus pacientes e episódios/)
})

test('RLS adiciona escopo restritivo para especialista vinculado sem bloquear administracao e recepcao', () => {
  assert.match(migration, /clinica_usuario_pode_acessar_atendimento/)
  assert.match(migration, /p\.role = 'admin_grupo'/)
  assert.match(migration, /coalesce\(p\.is_tenant_admin, false\)/)
  assert.match(migration, /or not exists \(/)
  assert.match(migration, /as restrictive/)
  assert.match(migration, /for all/)
})

test('workspace do atendimento prioriza acoes rapidas e checklist assistido local', () => {
  assert.match(attendancePage, /Iniciar atendimento/)
  assert.match(attendancePage, /Sinais vitais/)
  assert.match(attendancePage, /Prescrever/)
  assert.match(attendancePage, /Solicitar exame/)
  assert.match(attendancePage, /Assistente do atendimento/)
  assert.match(attendancePage, /Resumo local · sem envio externo/)
  assert.match(attendancePage, /pendenciasAtendimento/)
  assert.match(attendancePage, /copiarResumoAssistido/)
})

test('painel duplicado lateral de prescricoes e exames foi removido', () => {
  const occurrences = attendancePage.match(/Prescrições e exames/g) || []
  assert.ok(occurrences.length <= 3)
  assert.doesNotMatch(attendancePage, /sideTab/)
  assert.doesNotMatch(attendancePage, /setSideTab/)
})
