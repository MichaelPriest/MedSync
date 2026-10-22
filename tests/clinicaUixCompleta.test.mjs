import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const clinicPages = [
  'AgendaClinica.jsx',
  'AtendimentosClinica.jsx',
  'AutorizacoesClinica.jsx',
  'ConfiguracoesClinica.jsx',
  'ContratosTabelasClinica.jsx',
  'ConveniosClinica.jsx',
  'DashboardClinica.jsx',
  'FaturamentoClinicaTiss.jsx',
  'FinanceiroClinica.jsx',
  'GlosasRecursosClinica.jsx',
  'LotesClinicaTiss.jsx',
  'PacientesClinica.jsx',
  'ProfissionaisClinica.jsx',
  'ProntuarioClinica.jsx',
  'RecepcaoTabletClinica.jsx',
  'TabelasClinica.jsx',
  'UnidadesClinica.jsx',
].map((file) => 'src/pages/app/clinica/' + file)

const read = (path) => fs.readFileSync(path, 'utf8')

const ui = read('src/components/clinica/ClinicUI.jsx')
const table = read('src/components/clinica/ClinicDataTable.jsx')
const overlay = read('src/components/clinica/ClinicOverlay.jsx')
const agendaBoard = read('src/components/clinica/ClinicAgendaBoard.jsx')
const sidebar = read('src/components/layout/AppSidebar.jsx')
const header = read('src/components/layout/AppHeader.jsx')
const dashboard = read('src/pages/app/clinica/DashboardClinica.jsx')
const agenda = read('src/pages/app/clinica/AgendaClinica.jsx')
const atendimentos = read('src/pages/app/clinica/AtendimentosClinica.jsx')
const glosasLegacy = read('src/pages/app/Glosas.jsx')
const recursosLegacy = read('src/pages/app/Recursos.jsx')

test('todas as paginas dedicadas da Clinica usam o shell visual compartilhado', () => {
  for (const path of clinicPages) {
    const source = read(path)
    assert.match(source, /<ClinicPage\b/, path + ' precisa usar ClinicPage')
    if (!path.endsWith('DashboardClinica.jsx')) {
      assert.match(source, /<ClinicPageHeader\b/, path + ' precisa usar ClinicPageHeader')
    }
  }
})

test('design system da Clinica possui hierarquia visual, busca, estados e responsividade', () => {
  assert.match(ui, /rounded-2xl border border-white\/80 bg-white\/85/)
  assert.match(ui, /bg-gradient-to-r from-\[#0757f2\] to-\[#356df3\]/)
  assert.match(ui, /function ClinicSearch/)
  assert.match(ui, /aria-label="Limpar busca"/)
  assert.match(ui, /function ClinicEmptyState/)
  assert.match(ui, /function ClinicMetricCard/)
  assert.match(ui, /trendLabel/)
})

test('tabelas da Clinica são responsivas, acessiveis e navegaveis por teclado', () => {
  assert.match(table, /Deslize para ver mais/)
  assert.match(table, /aria-label=\{caption\}/)
  assert.match(table, /event\.key === 'Enter'/)
  assert.match(table, /tabIndex=\{onRowClick \? 0/)
  assert.match(table, /scrollbar-thin/)
})

test('modais drawers e abas seguem a nova linguagem visual', () => {
  assert.match(overlay, /backdrop-blur-\[4px\]/)
  assert.match(overlay, /shadow-\[0_28px_90px/)
  assert.match(overlay, /export function ClinicTabs/)
  assert.match(overlay, /from-blue-500 to-indigo-500/)
  assert.match(overlay, /ClinicFormCompletion/)
})

test('navegacao da Clinica está agrupada por fluxo operacional completo', () => {
  for (const label of ['Início e recepção', 'Assistência ao paciente', 'Convênios e TISS', 'Financeiro e suprimentos', 'Cadastros e administração', 'Relatórios e integração']) {
    assert.match(sidebar, new RegExp(label))
  }
  for (const route of [
    '/clinica/recepcao-tablet',
    '/clinica/glosas-recursos',
    '/clinica/financeiro',
    '/clinica/configuracoes',
    '/clinica/contratos',
  ]) {
    assert.match(sidebar, new RegExp(route.replaceAll('/', '\\/')))
  }
})

test('topbar mantém seletor de unidade e busca todos os modulos da Clinica', () => {
  assert.match(header, /unidadeAtual/)
  assert.match(header, /Todas as [Uu]nidades/)
  assert.match(header, /Buscar módulos e atalhos da Clínica/)
  for (const route of ['/clinica/agenda', '/clinica/prontuario', '/clinica/faturamento-tiss', '/clinica/glosas-recursos']) {
    assert.match(header, new RegExp(route.replaceAll('/', '\\/')))
  }
})

test('dashboard da Clínica disponibiliza atalhos para todas as páginas operacionais', () => {
  for (const route of [
    '/clinica/recepcao-tablet',
    '/clinica/agenda',
    '/clinica/fila-chamadas',
    '/clinica/painel-chamadas',
    '/clinica/transmissao',
    '/clinica/pacientes',
    '/clinica/profissionais',
    '/clinica/atendimentos',
    '/clinica/prontuario',
    '/clinica/autorizacoes',
    '/clinica/faturamento-tiss',
    '/clinica/lotes-tiss',
    '/clinica/glosas-recursos',
    '/clinica/financeiro',
    '/clinica/compras-estoque',
    '/clinica/catalogo-itens',
    '/clinica/estrutura-fisica',
    '/clinica/unidades',
    '/clinica/convenios',
    '/clinica/tabelas',
    '/clinica/contratos',
    '/clinica/configuracoes',
    '/clinica/relatorios',
  ]) {
    assert.ok(dashboard.includes(`to: '${route}'`), 'Dashboard precisa incluir ' + route)
  }
  assert.match(dashboard, /Todos os módulos da Clínica/)
  assert.match(dashboard, /Buscar página ou funcionalidade/)
  assert.match(dashboard, /Navegação completa/)
})

test('dashboard agenda e atendimentos usam superfícies operacionais sem imagens fixas pesadas', () => {
  assert.doesNotMatch(dashboard, /HERO_IMAGE/)
  assert.match(dashboard, /Seu dia clínico em um só lugar/)
  assert.match(dashboard, /Todas as unidades/)
  assert.match(agenda, /<ClinicPageHeader/)
  assert.match(agenda, /<ClinicMetricCard/)
  assert.match(agendaBoard, /rounded-3xl/)
  assert.doesNotMatch(atendimentos, /PATIENT_AVATAR/)
  assert.match(atendimentos, /patientInitials/)
  assert.match(atendimentos, /Visão do especialista/)
})

test('rotas detalhadas de glosa e recurso adotam o shell da Clinica quando acessadas pela Clinica', () => {
  assert.match(glosasLegacy, /isClinicRoute/)
  assert.match(glosasLegacy, /<ClinicPageHeader/)
  assert.match(glosasLegacy, /\/clinica\/conciliacao\/\$\{id\}\/recursos/)
  assert.match(recursosLegacy, /isClinicRoute/)
  assert.match(recursosLegacy, /<ClinicPageHeader/)
  assert.match(recursosLegacy, /<ClinicTabs/)
})
