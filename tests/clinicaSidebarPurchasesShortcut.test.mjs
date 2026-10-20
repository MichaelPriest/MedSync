import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const sidebar = fs.readFileSync(new URL('../src/components/layout/AppSidebar.jsx', import.meta.url), 'utf8')

test('atalho Compras e Estoque aparece na navegação efetiva do módulo Clínica', () => {
  const clinicMenu = sidebar.slice(sidebar.indexOf('const clinicMenuItems'), sidebar.indexOf('const userMenuItems'))
  assert.match(clinicMenu, /href: '\/clinica\/compras-estoque', label: 'Compras e Estoque'/)
  assert.match(clinicMenu, /feature: 'clinica_faturamento_tiss'/)
})

test('Estrutura Física também aparece na navegação da Clínica', () => {
  const clinicMenu = sidebar.slice(sidebar.indexOf('const clinicMenuItems'), sidebar.indexOf('const userMenuItems'))
  assert.match(clinicMenu, /href: '\/clinica\/estrutura-fisica', label: 'Estrutura Física'/)
})
