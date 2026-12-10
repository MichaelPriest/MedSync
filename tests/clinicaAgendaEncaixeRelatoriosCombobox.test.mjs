import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const agenda = read('src/pages/app/clinica/AgendaClinica.jsx')
const runtime = read('src/services/clinicaTissRuntimeService.js')
const migration = read('supabase/migrations/20261004193000_clinica_agenda_encaixe_rpc.sql')
const reports = read('src/services/clinicaRelatoriosService.js')
const reportsPage = read('src/pages/app/clinica/RelatoriosClinica.jsx')
const app = read('src/App.jsx')
const sidebar = read('src/components/layout/AppSidebar.jsx')
const header = read('src/components/layout/AppHeader.jsx')
const lotes = read('src/pages/app/clinica/LotesClinicaTiss.jsx')
const pacientes = read('src/pages/app/clinica/PacientesClinica.jsx')
const profissionais = read('src/pages/app/clinica/ProfissionaisClinica.jsx')
const faturamento = read('src/pages/app/clinica/FaturamentoClinicaTiss.jsx')
const board = read('src/components/clinica/ClinicAgendaBoard.jsx')
const complemento = read('src/components/clinica/ProntuarioComplementarClinica.jsx')

test('agenda pesquisa paciente por nome CPF e prontuário', () => {
  assert.match(agenda, /ClinicCombobox/)
  assert.match(agenda, /Digite nome, CPF ou prontuário/)
  assert.match(agenda, /item\.cpf \? 'CPF '/)
  assert.match(agenda, /item\.numero_prontuario \? 'Prontuário '/)
})

test('encaixe exige motivo, não permite recorrência e preserva bloqueio do paciente', () => {
  assert.match(runtime, /clinica_criar_agendamento_encaixe/)
  assert.match(runtime, /Encaixe não pode ser criado como recorrência/)
  assert.match(migration, /MOTIVO_ENCAIXE_OBRIGATORIO/)
  assert.match(migration, /p_profissional_id is null/)
  assert.match(migration, /public\.clinica_criar_agendamento\([\s\S]*?p_paciente_id,[\s\S]*?null,[\s\S]*?p_convenio_id/)
  assert.match(migration, /encaixe = true/)
  assert.match(agenda, /Permitir encaixe no horário do profissional/)
  assert.match(agenda, /Motivo do encaixe/)
})

test('cancelamento exige motivo e registra quem cancelou', () => {
  assert.match(runtime, /Informe o motivo do cancelamento/)
  assert.match(runtime, /patch\.cancelado_por = authData\?\.user\?\.id/)
  assert.match(runtime, /patch\.motivo_cancelamento/)
})

test('relatórios da Clínica possuem rota própria e navegação própria', () => {
  assert.match(app, /path="\/clinica\/relatorios"/)
  assert.match(sidebar, /href: '\/clinica\/relatorios'/)
  assert.match(header, /to: '\/clinica\/relatorios'/)
  assert.match(reportsPage, /Relatórios da Clínica/)
  assert.match(reportsPage, /Contas dos lotes/)
})

test('relatório de contas usa somente estruturas oficiais e pagamento com evidência', () => {
  for (const table of ['clinica_lotes_tiss', 'conciliacoes', 'glosas', 'recursos']) {
    assert.match(reports, new RegExp("from\\('" + table + "'\\)"))
  }
  assert.doesNotMatch(reports, /clinica_financeiro_titulos|clinica_financeiro_movimentos/)
  assert.match(reports, /data_pagamento_realizada/)
  assert.match(reports, /pagamentoEvidenciado \? Number\(conciliacao\?\.valor_pago/)
  assert.match(reports, /\.in\('conciliacao_id', conciliacaoIds\)/)
  assert.match(reports, /loteEntraNoRelatorio/)
  assert.match(reports, /'cancelado'.*'cancelada'.*'excluido'.*'excluida'/s)
  assert.match(reports, /filter\(loteEntraNoRelatorio\)/)
})

test('relatórios possuem filtro por período, convênio e status', () => {
  assert.match(reportsPage, /type="date" value=\{inicio\}/)
  assert.match(reportsPage, /type="date" value=\{fim\}/)
  assert.match(reportsPage, /Buscar convênio/)
  assert.match(reportsPage, /Buscar status/)
})

test('listas de entidades principais usam combobox pesquisável', () => {
  assert.match(lotes, /Digite o nome do convênio/)
  assert.match(pacientes, /Digite o nome do convênio/)
  assert.match(profissionais, /Digite nome ou e-mail do usuário/)
  assert.match(profissionais, /Digite código ou descrição do CBO/)
  assert.match(faturamento, /Buscar operadora/)
  assert.match(faturamento, /Digite nome, especialidade ou CBO/)
  assert.match(board, /Digite nome do paciente/)
  assert.match(board, /Digite nome do profissional/)
  assert.match(complemento, /Digite nome ou especialidade/)
})

test('migration do encaixe mantém acesso restrito ao authenticated', () => {
  assert.match(migration, /security definer/i)
  assert.match(migration, /auth\.uid\(\)/)
  assert.match(migration, /USUARIO_SEM_ACESSO_A_ORGANIZACAO/)
  assert.match(migration, /revoke all on function[\s\S]*from public, anon/)
  assert.match(migration, /grant execute on function[\s\S]*to authenticated/)
})
