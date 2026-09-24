import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), 'utf8')

const relatorios = read('../src/pages/app/Relatorios.jsx')
const detalhes = read('../src/pages/app/DetalhesConciliacao.jsx')
const resumo = read('../src/pages/app/ResumoConciliacao.jsx')
const guias = read('../src/pages/app/GuiasConciliacao.jsx')
const helper = read('../src/utils/detalhesConciliacaoFinanceiro.js')

test('Recurso Deferido financeiro vem de pagamento efetivo, não da resposta do recurso', () => {
  assert.match(relatorios, /const valorRecursoDeferido = Number\(valorPagoRecursoPeriodo\.toFixed\(2\)\)/)
  assert.match(relatorios, /valorRecursado - valorRecursoDeferido - valorRecursoIndeferido/)
  assert.match(relatorios, /Recurso Deferido \(Pago\)/)
  assert.match(relatorios, /efetivamente pago em demonstrativo TISS/)
})

test('valor_deferido da resposta não aparece como valor financeiro nas telas', () => {
  for (const source of [relatorios, detalhes, resumo, guias]) {
    assert.doesNotMatch(source, /recurso\.valor_deferido/)
    assert.doesNotMatch(source, /\br\.valor_deferido\b/)
  }
})

test('detalhes usa demonstrativo de recurso e guia paga como evidência', () => {
  assert.match(helper, /extrairPagamentosPorDemonstrativo\(metadata\)/)
  assert.match(helper, /item\?\.categoriaPagamento === 'recurso'/)
  assert.match(helper, /guia\?\.valor_recurso_deferido/)
  assert.match(helper, /totalRecursos - totalRecursosDeferidos - totalRecursosIndeferidos/)
})

test('resumo e guias exibem deferido pago a partir das guias TISS', () => {
  assert.match(resumo, /Number\(guia\.valor_recurso_deferido\)/)
  assert.match(resumo, /Recurso Deferido \(Pago\)/)
  assert.match(guias, /Number\(guia\.valor_recurso_deferido\)/)
  assert.match(guias, /Recurso Deferido \(Pago\)/)
})

test('resposta da operadora pode ser usada apenas como pista técnica de compatibilidade legada', () => {
  assert.match(relatorios, /const referenciaLegadaPagamentoRecurso = recursosConsolidados\.deferido/)
  assert.match(relatorios, /Esse valor NÃO entra/)
  assert.match(helper, /positive\(recursosConsolidados\.deferido\)/)
})
