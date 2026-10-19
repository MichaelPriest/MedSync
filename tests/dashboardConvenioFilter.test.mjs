import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'

const dashboard = fs.readFileSync(
  new URL('../src/pages/app/Dashboard.jsx', import.meta.url),
  'utf8',
)

test('Dashboard possui filtro visível por convênio', () => {
  assert.match(dashboard, /data-manual-id="dashboard-convenio"/)
  assert.match(dashboard, /Todos os convênios/)
  assert.match(dashboard, /convenioSelecionado/)
  assert.match(dashboard, /conveniosDisponiveis/)
  assert.match(dashboard, /Filtrar Dashboard por convênio/)
})

test('filtro de convênio é aplicado às conciliações e glosas', () => {
  assert.match(dashboard, /query = query\.eq\('convenio_id', convenioSelecionado\)/)
  assert.match(dashboard, /queryGlosas = queryGlosas\.eq\('convenio_id', convenioSelecionado\)/)
  assert.match(dashboard, /queryPagamentos = queryPagamentos\.eq\('convenio_id', convenioSelecionado\)/)
  assert.match(dashboard, /queryNotas = queryNotas\.eq\('convenio_id', convenioSelecionado\)/)
})

test('recursos são filtrados pelo convênio da conciliação relacionada', () => {
  assert.match(dashboard, /conciliacoes!inner\(convenio_id\)/)
  assert.match(dashboard, /queryRecursos = queryRecursos\.eq\('conciliacoes\.convenio_id', convenioSelecionado\)/)
})

test('modais, métricas, gráficos e exportação usam o mesmo filtro', () => {
  assert.match(dashboard, /buscarDadosSemPeriodo\(tenantId, unidadeId, convenioSelecionado\)/)
  assert.match(dashboard, /queryAnos = queryAnos\.eq\('convenio_id', convenioSelecionado\)/)
  assert.match(dashboard, /buscarConciliacoesPorPeriodo\(tenantAtual\.id, unidadeAtual\?\.id\)/)
  assert.match(dashboard, /gerarCsvDashboard\(conciliacoes\)/)
  assert.match(dashboard, /\[mesSelecionado, anoSelecionado, convenioSelecionado\]/)
})

test('lista de convênios é isolada por tenant', () => {
  assert.match(dashboard, /\.from\('convenios'\)/)
  assert.match(dashboard, /\.eq\('tenant_id', tenantAtual\.id\)/)
  assert.match(dashboard, /\.order\('nome', \{ ascending: true \}\)/)
})
