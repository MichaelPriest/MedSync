import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const header = read('src/components/layout/AppHeader.jsx')
const sidebar = read('src/components/layout/AppSidebar.jsx')
const nav = read('src/components/clinica/ClinicaTissNav.jsx')

test('busca global da Clínica usa ícone semântico por atalho, não uma lupa genérica', () => {
  assert.match(header, /Dashboard da Clínica[^\n]+icon: LayoutDashboard/)
  assert.match(header, /Pacientes e beneficiários[^\n]+icon: UsersRound/)
  assert.match(header, /Profissionais[^\n]+icon: UserCog/)
  assert.match(header, /Agenda[^\n]+icon: CalendarDays/)
  assert.match(header, /Atendimentos[^\n]+icon: Stethoscope/)
  assert.match(header, /Prontuário[^\n]+icon: BookOpen/)
  assert.match(header, /Autorizações TISS[^\n]+icon: ShieldCheck/)
  assert.match(header, /Faturamento TISS[^\n]+icon: FileText/)
  assert.match(header, /Lotes TISS[^\n]+icon: Layers3/)
  assert.match(header, /Glosas e recursos[^\n]+icon: FileWarning/)
  assert.match(header, /Financeiro[^\n]+icon: WalletCards/)
  assert.match(header, /Tabelas TISS[^\n]+icon: FileSpreadsheet/)
  assert.match(header, /<MedSyncSidebarIcon href=\{item\.to\} fallback=\{Icon\} compact\s*\/>/)
  assert.doesNotMatch(header, /clinicSearchResults[\s\S]{0,1800}<Search className="h-3\.5 w-3\.5"/)
})

test('sidebar mantém os mesmos significados visuais da navegação clínica', () => {
  assert.match(sidebar, /Profissionais', icon: UserCog/)
  assert.match(sidebar, /Atendimentos', icon: Stethoscope/)
  assert.match(sidebar, /Autorizações', icon: ShieldCheck/)
  assert.match(nav, /Visão geral', icon: LayoutDashboard/)
  assert.match(nav, /Profissionais', icon: UserCog/)
  assert.match(nav, /Atendimentos', icon: Stethoscope/)
  assert.match(nav, /Autorizações', icon: ShieldCheck/)
})

test('atalhos administrativos e financeiros também têm símbolos próprios', () => {
  assert.match(header, /Unidades[^\n]+icon: Building2/)
  assert.match(header, /Convênios[^\n]+icon: Shield/)
  assert.match(header, /Configurações da Clínica[^\n]+icon: Settings/)
  assert.match(header, /Relatórios[^\n]+icon: BarChart3/)
  assert.match(header, /Conciliação[^\n]+icon: CircleDollarSign/)
})
