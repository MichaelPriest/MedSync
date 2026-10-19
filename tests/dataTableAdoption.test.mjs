import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('DataTable reutilizável usa TanStack para ordenação, filtro e paginação', () => {
  const source = read('src/components/ui/DataTable.jsx')
  assert.match(source, /@tanstack\/react-table/)
  assert.match(source, /getSortedRowModel/)
  assert.match(source, /getFilteredRowModel/)
  assert.match(source, /getPaginationRowModel/)
  assert.match(source, /setPageSize/)
})

test('páginas operacionais prioritárias usam o DataTable compartilhado', () => {
  const pages = [
    'src/pages/app/FechamentoMensal.jsx',
    'src/pages/app/DashboardExecutivo.jsx',
    'src/pages/app/CentralPendencias.jsx',
    'src/pages/app/CentralGlosasRecursos.jsx',
    'src/pages/app/RetornosTiss.jsx',
    'src/pages/app/GuiasConciliacao.jsx',
  ]

  for (const page of pages) {
    const source = read(page)
    assert.match(source, /components\/ui\/DataTable/)
    assert.match(source, /<DataTable/)
  }
})

test('telas convertidas não mantêm tabela HTML paralela', () => {
  const pages = [
    'src/pages/app/FechamentoMensal.jsx',
    'src/pages/app/DashboardExecutivo.jsx',
    'src/pages/app/CentralPendencias.jsx',
    'src/pages/app/CentralGlosasRecursos.jsx',
    'src/pages/app/RetornosTiss.jsx',
    'src/pages/app/GuiasConciliacao.jsx',
  ]

  for (const page of pages) {
    assert.doesNotMatch(read(page), /<table\b/)
  }
})

test('Central de Pendências usa somente evidência real para reconhecer pagamento', () => {
  const source = read('src/pages/app/CentralPendencias.jsx')
  assert.match(source, /temEvidenciaPagamento/)
  assert.match(source, /valorPagoEvidenciado/)
  assert.doesNotMatch(source, /valor_pago\s*\|\|\s*0\)\s*>\s*0/)
})


test('Guias da Conciliação usa DataTable paginado e preserva dados Solus', () => {
  const source = read('src/pages/app/GuiasConciliacao.jsx')
  assert.match(source, /<DataTable/)
  assert.match(source, /pageSize=\{50\}/)
  assert.match(source, /pageSizeOptions=\{\[25, 50, 100, 250\]\}/)
  assert.match(source, /numero_conta_solus/)
  assert.match(source, /plano_solus/)
  assert.match(source, /prestador_solus/)
  assert.match(source, /buscarTodasPaginas/)
  assert.doesNotMatch(source, /for \(const guia of guiasList\)[\s\S]*\.eq\('guia_tiss_id', guia\.id\)/)
})


test('PDF Solus mapeia conta diretamente para Guia Operadora', () => {
  const nova = read('src/pages/app/NovaConciliacao.jsx')
  const guias = read('src/pages/app/GuiasConciliacao.jsx')
  assert.match(nova, /numero_guia_operadora: guia\.conta \|\| null/)
  assert.doesNotMatch(guias, /header: 'Conta'/)
  assert.match(guias, /header: 'Guia Operadora'/)
})
