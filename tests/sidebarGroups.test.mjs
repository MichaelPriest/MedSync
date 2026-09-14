import assert from 'node:assert/strict'
import fs from 'node:fs'

const sidebar = fs.readFileSync(new URL('../src/components/layout/AppSidebar.jsx', import.meta.url), 'utf8')

for (const group of ['Visão Geral', 'Operação', 'Financeiro', 'TISS e Integrações', 'Cadastros', 'Análises e Alertas']) {
  assert.match(sidebar, new RegExp(`label: '${group}'`))
}

assert.match(sidebar, /aria-expanded=\{isExpanded\}/)
assert.match(sidebar, /aria-controls=\{`sidebar-group-\$\{group\.id\}`\}/)
assert.match(sidebar, /expandedMenus\[group\.id\] \?\? groupIsActive/)
assert.match(sidebar, /toggleMenu\(group\.id, groupIsActive\)/)
assert.match(sidebar, /rotate-180/)
assert.match(sidebar, /border-l border-gray-100 pl-2/)

assert.match(sidebar, /\/conciliacao\/dashboard-executivo/)
assert.match(sidebar, /\/conciliacao\/pendencias/)
assert.match(sidebar, /\/conciliacao\/bancaria/)
assert.match(sidebar, /\/conciliacao\/glosas-recursos/)
assert.match(sidebar, /\/conciliacao\/fechamento-mensal/)
assert.match(sidebar, /\/integracoes\/tiss\/retornos/)
assert.match(sidebar, /\/integracoes\/tiss\/atualizacao/)
assert.match(sidebar, /\/integracoes\/tiss\/automacao/)
assert.doesNotMatch(sidebar, /glosas, recursos e recuperação/i)

console.log('sidebarGroups tests passed')
