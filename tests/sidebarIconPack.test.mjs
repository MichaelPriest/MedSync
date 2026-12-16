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
  assert.match(pack, /color: onDark \? 'var\(--ms-icon-dark-fg\)' : 'var\(--ms-icon-fg\)'/)
  assert.match(pack, /backgroundColor: onDark \? 'var\(--ms-icon-dark-bg\)' : 'var\(--ms-icon-bg\)'/)
  assert.match(pack, /const colors = active\s*\? \['#ffffff', '#1d4ed8', '#ffffff', '#1d4ed8'\]/)
})

test('todos os atalhos e cabeçalhos usam pictogramas próprios exportados',()=>{
  const core = read('src/components/layout/MedSyncCoreIcons.jsx')
  const tiss = read('src/components/layout/MedSyncTissIcons.jsx')
  const names = new Set([...core.matchAll(/export const (\w+) = createGlyph\(/g),...tiss.matchAll(/export function (\w+)\(/g)].map(m=>m[1]))
  const mappings = [...pack.matchAll(/^\s*'([^']+)': \[(\w+), '([a-z]+)'\],$/gm)]
  assert.equal(mappings.length, keys.size)
  for(const [,key,icon] of mappings) assert.ok(names.has(icon), 'Pictograma não exportado: '+key+' → '+icon)
  assert.match(core,/viewBox="0 0 24 24"/)
  assert.match(core,/color=\x27currentColor\x27/)
  assert.match(tiss,/viewBox="0 0 24 24"/)
  assert.doesNotMatch(pack,/from 'lucide-react'/)
})

test('componentes internos reutilizam o catálogo e preenchem ícones ausentes',()=>{
  const ui=read('src/components/clinica/ClinicUI.jsx')
  const overlay=read('src/components/clinica/ClinicOverlay.jsx')
  const patient=read('src/components/clinica/ClinicPatientSections.jsx')
  const agenda=read('src/pages/app/clinica/AgendaClinica.jsx')
  assert.match(ui,/MedSyncSidebarIcon href=\{pathname\}/)
  assert.match(ui,/MedSyncContextIcon label=\{title\}/)
  assert.equal((overlay.match(/MedSyncContextIcon label=\{title\}/g)||[]).length,2)
  assert.match(overlay,/MedSyncContextIcon label=\{item.label\}/)
  assert.match(patient,/PatientSectionIcon section=\{id\}/)
  assert.match(agenda,/VinculoAutorizacaoIcon/)
  assert.match(agenda,/BaixaSequencialIcon/)
})
