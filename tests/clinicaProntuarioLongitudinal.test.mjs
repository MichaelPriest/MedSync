import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync('src/pages/app/clinica/ProntuarioClinica.jsx', 'utf8')
const service = fs.readFileSync('src/services/clinicaProntuarioService.js', 'utf8')
const runtime = fs.readFileSync('src/services/clinicaTissRuntimeService.js', 'utf8')
const migration = fs.readFileSync('supabase/migrations/20260926205000_clinica_prontuario_unico_longitudinal.sql', 'utf8')

test('prontuario e agrupado por paciente e atendimentos sao episodios', () => {
  assert.match(page, /const prontuarios = useMemo/)
  assert.match(page, /Um prontuário longitudinal por paciente/)
  assert.match(page, /Episódios do prontuário/)
  assert.match(runtime, /clinica_pacientes\(nome,numero_prontuario\)/)
  assert.match(service, /carregarProntuarioLongitudinalClinica/)
  assert.match(service, /\.eq\('paciente_id', pacienteId\)/)
})

test('timeline longitudinal agrega dados clinicos, administrativos e TISS', () => {
  assert.match(page, /Linha do tempo longitudinal/)
  assert.match(service, /clinica_prontuario_evolucoes/)
  assert.match(service, /clinica_prescricoes/)
  assert.match(service, /clinica_exames/)
  assert.match(service, /clinica_guias_tiss/)
  assert.match(service, /clinica_autorizacoes_tiss/)
})

test('correcao de registro assinado usa adendo sem sobrescrever original', () => {
  assert.match(migration, /registro_origem_id/)
  assert.match(migration, /ADENDO_EXIGE_REGISTRO_ORIGINAL_ASSINADO/)
  assert.match(migration, /ADENDO_DEVE_PERTENCER_AO_MESMO_PACIENTE/)
  assert.match(page, /abrirAdendoEvolucao/)
  assert.match(service, /clinica_criar_adendo_evolucao/)
})

test('adendo pode ser concluido mesmo quando o episodio original ja esta encerrado', () => {
  assert.match(page, /const ehAdendo = item\?\.natureza === 'adendo' \|\| item\?\.tipo === 'adendo'/)
  assert.match(page, /!fechado \|\| item\.natureza === 'adendo' \|\| item\.tipo === 'adendo'/)
  assert.match(page, /Confira e assine o adendo para torná-lo imutável/)
})

test('autosave possui historico versionado privado por usuario', () => {
  assert.match(migration, /clinica_prontuario_rascunho_versoes/)
  assert.match(migration, /new\.versao:=greatest\(old\.versao,1\)\+1/)
  assert.match(migration, /usuario_id=\(select auth\.uid\(\)\)/)
  assert.match(migration, /grant select on table public\.clinica_prontuario_rascunho_versoes to authenticated/)
})

test('camada longitudinal e templates aceitam contexto sem duplicar prontuario', () => {
  assert.match(migration, /medicacao_continua/)
  assert.match(migration, /informacao_permanente/)
  assert.match(migration, /especialidade text/)
  assert.match(migration, /tipo_atendimento text/)
  assert.match(service, /template\.especialidade/)
  assert.match(service, /template\.tipo_atendimento/)
})


test('historico do autosave pode ser consultado e restaurado sem apagar versoes antigas', () => {
  assert.match(service, /listarVersoesRascunhoProntuarioClinica/)
  assert.match(service, /clinica_prontuario_rascunho_versoes/)
  assert.match(service, /dataVersao: item\.snapshot_em/)
  assert.match(page, /Versões do rascunho/)
  assert.match(page, /restaurarVersaoRascunhoEvolucao/)
  assert.match(page, /Restaurar esta versão/)
  assert.match(page, /restaurada como novo estado do rascunho/)
  assert.match(page, /salvarRascunhoProntuarioClinica\(\{/)
})
