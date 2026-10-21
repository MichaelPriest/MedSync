import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const sidebar = fs.readFileSync(new URL('../src/components/layout/AppSidebar.jsx', import.meta.url), 'utf8')
const clinicMenu = sidebar.slice(sidebar.indexOf('const clinicMenuItems'), sidebar.indexOf('const userMenuItems'))

test('atalhos clínicos estão agrupados por fluxo operacional', () => {
  for (const group of [
    'Início e recepção',
    'Assistência ao paciente',
    'Convênios e TISS',
    'Financeiro e suprimentos',
    'Cadastros e administração',
    'Relatórios e integração',
  ]) assert.ok(clinicMenu.includes(`group: '${group}'`), `grupo ausente: ${group}`)
})

test('menu da clínica mantém o financeiro clínico sem atalhos do produto Conciliações', () => {
  assert.ok(clinicMenu.includes("href: '/clinica/catalogo-itens', label: 'Cadastro de itens'"))
  assert.ok(clinicMenu.includes("href: '/clinica/financeiro', label: 'Financeiro da clínica'"))
  assert.doesNotMatch(clinicMenu, /href: '\/conciliacao/)
  assert.doesNotMatch(clinicMenu, /href: '\/dashboard'/)
})

test('painel de chamadas permanece disponível e atalho de mídia não é confundido com painel', () => {
  assert.ok(clinicMenu.includes("href: '/clinica/painel-chamadas', label: 'Painel de chamadas / TV'"))
  assert.doesNotMatch(clinicMenu, /label: 'Transmitir mídia \(DLNA\)'/)
})

test('configurações da Clínica oferecem navegação por seção sem misturar Conciliações', async () => {
  const settings = fs.readFileSync(new URL('../src/pages/app/clinica/ConfiguracoesClinica.jsx', import.meta.url), 'utf8')
  for (const section of ['clinica-agenda', 'clinica-numeracao', 'clinica-notificacoes', 'clinica-regras-tiss']) {
    assert.ok(settings.includes(`id="${section}"`), `âncora ausente: ${section}`)
    assert.ok(settings.includes(`href="#${section}"`), `atalho ausente: ${section}`)
  }
  assert.ok(settings.includes('aria-label="Seções das configurações da Clínica"'))
})

test('configurações gerais direcionam para integrações reais sem toggles simulados', async () => {
  const settings = fs.readFileSync(new URL('../src/pages/app/ConfiguracoesSistema.jsx', import.meta.url), 'utf8')
  const integrations = settings.slice(settings.indexOf('const IntegracoesTab'), settings.indexOf('// COMPONENTE PRINCIPAL', settings.indexOf('const IntegracoesTab')))
  assert.ok(integrations.includes("path: '/configuracoes/integracao'"))
  assert.ok(integrations.includes("path: '/integracoes/tiss/retornos'"))
  assert.ok(integrations.includes("path: '/integracoes/tiss/automacao'"))
  assert.doesNotMatch(integrations, /const \[integracoes, setIntegracoes\]/)
  assert.doesNotMatch(integrations, /handleToggle/)
})
