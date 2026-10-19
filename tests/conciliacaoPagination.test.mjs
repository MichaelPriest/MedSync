import assert from 'node:assert/strict'
import test from 'node:test'
import { buscarTodasPaginas } from '../src/lib/supabase/queryAllPages.js'

test('buscarTodasPaginas ultrapassa o limite de 1000 linhas do Supabase', async () => {
  const source = Array.from({ length: 2171 }, (_, index) => ({ id: index + 1 }))

  const criarQuery = () => ({
    async range(inicio, fim) {
      return { data: source.slice(inicio, fim + 1), error: null }
    },
  })

  const result = await buscarTodasPaginas(criarQuery)
  assert.equal(result.error, null)
  assert.equal(result.data.length, 2171)
  assert.equal(result.data[0].id, 1)
  assert.equal(result.data.at(-1).id, 2171)
})

test('telas principais da conciliação usam paginação para guias', async () => {
  const fs = await import('node:fs')
  for (const path of [
    '../src/pages/app/GuiasConciliacao.jsx',
    '../src/pages/app/DetalhesConciliacao.jsx',
    '../src/pages/app/ListarConciliacoes.jsx',
    '../src/pages/app/ResumoConciliacao.jsx',
  ]) {
    const source = fs.readFileSync(new URL(path, import.meta.url), 'utf8')
    assert.match(source, /buscarTodasPaginas/)
    assert.match(source, /from\('guias_tiss'\)/)
  }
})
