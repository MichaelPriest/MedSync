import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync('src/pages/app/clinica/ProntuarioClinica.jsx', 'utf8')
const complementar = fs.readFileSync('src/components/clinica/ProntuarioComplementarClinica.jsx', 'utf8')
const service = fs.readFileSync('src/services/clinicaProntuarioService.js', 'utf8')
const workspaceService = fs.readFileSync('src/services/clinicaWorkspaceService.js', 'utf8')
const runtime = fs.readFileSync('src/services/clinicaTissRuntimeService.js', 'utf8')
const migration = fs.readFileSync('supabase/migrations/20260926205000_clinica_prontuario_unico_longitudinal.sql', 'utf8')
const finalizadosMigration = fs.readFileSync('supabase/migrations/20260926213500_clinica_prontuario_finalizados_imutaveis.sql', 'utf8')
const adendosMigration = fs.readFileSync('supabase/migrations/20260926214500_clinica_prontuario_adendos_finalizados.sql', 'utf8')
const encerramentoMigration = fs.readFileSync('supabase/migrations/20260926220500_clinica_encerramento_imutavel_adendo.sql', 'utf8')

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


test('triagem concluida e avaliacao finalizada nao podem ser sobrescritas', () => {
  assert.match(finalizadosMigration, /TRIAGEM_CONCLUIDA_IMUTAVEL/)
  assert.match(finalizadosMigration, /AVALIACAO_FINALIZADA_IMUTAVEL/)
  assert.match(finalizadosMigration, /before update or delete on public\.clinica_triagens/)
  assert.match(finalizadosMigration, /old\.status in \('concluida','cancelada'\)/)
  assert.match(workspaceService, /\.from\('clinica_triagens'\)\s*\.insert\(/)
  assert.match(workspaceService, /A triagem deste episódio já foi concluída e não pode ser sobrescrita/)
  assert.match(workspaceService, /\.in\('status', \['solicitada', 'em_avaliacao'\]\)/)
  assert.match(complementar, /!fechado && !latestTriagem/)
  assert.match(complementar, /Concluída · imutável/)
  assert.match(complementar, /!\['concluida', 'cancelada'\]\.includes\(item\.status\)/)
})


test('triagem e avaliacao finalizadas aceitam somente correcao por adendo auditavel', () => {
  assert.match(adendosMigration, /create table if not exists public\.clinica_prontuario_adendos/)
  assert.match(adendosMigration, /tipo_registro in \('triagem','avaliacao_interprofissional'\)/)
  assert.match(adendosMigration, /REGISTRO_ORIGINAL_NAO_FINALIZADO_OU_NAO_LOCALIZADO/)
  assert.match(adendosMigration, /ADENDO_DEVE_PERTENCER_AO_MESMO_EPISODIO_E_PACIENTE/)
  assert.match(adendosMigration, /ADENDO_PRONTUARIO_ASSINADO_IMUTAVEL/)
  assert.match(adendosMigration, /extensions\.digest/)
  assert.match(adendosMigration, /security invoker/)
  assert.match(workspaceService, /criarAdendoRegistroClinicoClinica/)
  assert.match(workspaceService, /assinarAdendoRegistroClinicoClinica/)
  assert.match(service, /clinica_prontuario_adendos/)
  assert.match(complementar, /Adicionar adendo/)
  assert.match(complementar, /Salvar e assinar adendo/)
  assert.match(complementar, /renderAdendosRegistro\('triagem'/)
  assert.match(complementar, /renderAdendosRegistro\('avaliacao_interprofissional'/)
})


test('anamnese pode consultar e restaurar snapshots do autosave', () => {
  assert.match(complementar, /listarVersoesRascunhoProntuarioClinica/)
  assert.match(complementar, /abrirHistoricoRascunhoAnamnese/)
  assert.match(complementar, /restaurarVersaoRascunhoAnamnese/)
  assert.match(complementar, /Versões do rascunho da anamnese/)
  assert.match(complementar, /Restaurar esta versão/)
  assert.match(complementar, /restaurada como novo estado do rascunho da anamnese/)
  assert.match(complementar, /salvarRascunhoProntuarioClinica\(\{/)
})


test('encerramento finalizado e imutavel e correcoes usam adendo', () => {
  assert.match(encerramentoMigration, /ENCERRAMENTO_AMBULATORIAL_IMUTAVEL/)
  assert.match(encerramentoMigration, /before update or delete on public\.clinica_atendimento_encerramentos/)
  assert.match(encerramentoMigration, /'triagem','avaliacao_interprofissional','encerramento'/)
  assert.match(encerramentoMigration, /new\.tipo_registro='encerramento'/)
  assert.match(workspaceService, /'triagem', 'avaliacao_interprofissional', 'encerramento'/)
  assert.match(service, /Adendo do encerramento/)
  assert.match(complementar, /Atendimento concluído · imutável/)
  assert.match(complementar, /tipoRegistro: 'encerramento'/)
  assert.match(complementar, /renderAdendosRegistro\('encerramento'/)
})
