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

test('menu conecta a clínica à conciliação e inclui o catálogo de itens', () => {
  assert.match(clinicMenu, /href: '\/clinica\/catalogo-itens', label: 'Cadastro de itens'/)
  assert.match(clinicMenu, /href: '\/conciliacao', label: 'Conciliação de contas'/)
  assert.match(clinicMenu, /href: '\/conciliacao\/sem-xml', label: 'Contas sem XML'/)
  assert.match(clinicMenu, /href: '\/conciliacao\/importar-demonstrativo', label: 'Importar demonstrativo'/)
})

test('painel de chamadas permanece disponível e atalho de mídia não é confundido com painel', () => {
  assert.match(clinicMenu, /href: '\/clinica\/painel-chamadas', label: 'Painel de chamadas \/ TV'/)
  assert.doesNotMatch(clinicMenu, /label: 'Transmitir mídia \(DLNA\)'/)
})
