import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
const read = path => fs.readFileSync(new URL('../'+path, import.meta.url), 'utf8')
const app = read('src/components/layout/AppSidebar.jsx')
const saas = read('src/components/layout/SaasSidebar.jsx')
const products = read('src/components/layout/ProductSwitcher.jsx')
const pack = read('src/components/layout/MedSyncSidebarIcons.jsx')
const keys = new Set([...pack.matchAll(/^\s*'([^']+)': \[/gm)].map(m=>m[1]))
test('catálogo cobre todas as rotas e seções existentes da sidebar',()=>{
  const routes = new Set([...app.matchAll(/href: '([^']+)'/g),...saas.matchAll(/href: '([^']+)'/g)].map(m=>m[1]))
  for(const route of routes) assert.ok(keys.has(route), 'Ícone ausente: '+route)
  for(const [,section] of app.matchAll(/group: '([^']+)'/g)) assert.ok(keys.has(section),'Seção sem ícone: '+section)
  for(const section of ['Visão Geral','Clínica','Operação','Financeiro','TISS e Integrações','Cadastros','Análises e Alertas','Plataforma','produto-conciliacao','produto-clinica','sair','voltar']) assert.ok(keys.has(section))
})
test('pacote é usado na clínica, conciliação, SaaS e seletor de produto',()=>{
  assert.match(app, /MedSyncSidebarIcon section=\{item.group\}/)
  assert.match(app, /MedSyncSidebarIcon section=\{group.label\}/)
  assert.match(app, /MedSyncSidebarIcon href=\{item.href\}/)
  assert.match(saas, /MedSyncSidebarIcon section="Plataforma"/)
  assert.match(saas, /MedSyncSidebarIcon href=/)
  assert.match(products, /MedSyncSidebarIcon href=/)
  assert.match(pack, /aria-hidden="true"/)
  assert.match(pack, /dark:text-blue-300/)
  assert.match(pack, /active \? 'bg-blue-600 text-white/)
})
