import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync(new URL('../src/pages/app/DetalhesConciliacao.jsx', import.meta.url), 'utf8')

test('detalhes da conciliação usa a fonte financeira central', () => {
  assert.match(page, /calcularResumoFinanceiroConciliacao/)
  assert.doesNotMatch(page, /const valorPago = conciliacao\?\.valor_pago/)
  assert.doesNotMatch(page, /valorBaseAjustado - valorPago - totalTributos/)
  assert.doesNotMatch(page, /totalGlosas \+ totalTributos \+ totalRecursosIndeferidos/)
})

test('saldo é apresentado como bruto e tributo afeta apenas o líquido', () => {
  assert.match(page, /Saldo a Receber \(Bruto\)/)
  assert.match(page, /Cobrado - recebido - glosa aceita - recurso indeferido/)
  assert.match(page, /Recebido - tributos/)
})

test('observações deixam de ser um bloco bruto e ganham histórico pesquisável', () => {
  assert.match(page, /HistoricoObservacoes/)
  assert.match(page, /Histórico \/ Logs/)
  assert.match(page, /onAbrirCompleto=\{\(\) => setActiveTab\('historico'\)\}/)
  assert.doesNotMatch(page, /whitespace-pre-wrap max-h-60 overflow-y-auto\}\>\{conciliacao\.observacoes\}/)
})

test('glosa efetiva cruza recursos persistidos e metadata legado', () => {
  assert.match(page, /recurso\.metadata\?\.glosa_origem_id === glosa\.id/)
  assert.match(page, /statusEfetivo/)
  assert.match(page, /Recursada: R\$/)
})

test('carregamento financeiro falha inteiro quando alguma consulta falha', () => {
  assert.match(page, /Promise\.all/)
  assert.match(page, /const falhas =/)
  assert.match(page, /Erro ao carregar os dados completos da conciliação/)
})


test('detalhes exibe tributos por tipo e mantém fechamento com o total financeiro', () => {
  assert.match(page, /Tributos por tipo/)
  assert.match(page, /detalhamentoTributos\.itens\.map/)
  assert.match(page, /Total considerado/)
  assert.match(page, /Não detalhado/)
  assert.match(page, /Tributo \$\{item\.label\}/)
})


test('detalhes não expõe valor_deferido da resposta como dinheiro recebido', () => {
  assert.doesNotMatch(page, /recurso\.valor_deferido/)
  assert.match(page, /Deferido \(pago\)/)
  assert.match(page, /Recurso Deferido \(Pago\)/)
})
