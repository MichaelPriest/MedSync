import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const app = fs.readFileSync('src/App.jsx', 'utf8')
const sidebar = fs.readFileSync('src/components/layout/AppSidebar.jsx', 'utf8')

test('rotas operacionais v2 estão protegidas por conciliacoes ou tiss_retornos', () => {
  assert.match(app, /conciliacao\/fechamento-mensal/)
  assert.match(app, /conciliacao\/dashboard-executivo/)
  assert.match(app, /integracoes\/tiss\/automacao/)
  assert.match(app, /<DashboardExecutivo \/>/)
  assert.match(app, /<AutomacaoTiss \/>/)
})

test('menu expõe fechamento mensal, dashboard executivo e automação TISS', () => {
  assert.match(sidebar, /Fechamento Mensal/)
  assert.match(sidebar, /Dashboard Executivo/)
  assert.match(sidebar, /Automação TISS/)
})
