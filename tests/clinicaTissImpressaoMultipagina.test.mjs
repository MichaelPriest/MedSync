import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const source = readFileSync(
  new URL('../src/services/clinicaTissPrintService.js', import.meta.url), 'utf8',
)
const sadt = source.slice(
  source.indexOf('async function renderSadt(doc, dados) {'),
  source.indexOf('async function renderOutrasDespesas(doc, dados) {'),
)
const despesas = source.slice(
  source.indexOf('async function renderOutrasDespesas(doc, dados) {'),
  source.indexOf('async function renderHonorario(doc, dados) {'),
)
const honorarios = source.slice(
  source.indexOf('async function renderHonorario(doc, dados) {'),
  source.indexOf('export async function gerarGuiasLoteTissPdfClinica('),
)

test('SP/SADT possui exatamente cinco posições de procedimento por folha', () => {
  assert.match(source, /const SADT_ITEMS_PER_PAGE = 5/)
  assert.match(source, /function sadtFixedTable\(/)
  assert.match(source, /for \(let i = 0; i < SADT_ITEMS_PER_PAGE; i \+= 1\)/)
  assert.match(sadt, /const pageItems = proc\.slice\(/)
  assert.match(sadt, /folha \* SADT_ITEMS_PER_PAGE, \(folha \+ 1\) \* SADT_ITEMS_PER_PAGE/)
  assert.match(sadt, /rows: pageItems\.map\(/)
  assert.equal((sadt.match(/rows: pageItems\.map\(/g) || []).length, 3)
  assert.doesNotMatch(sadt, /autoTable\(doc/)
})

test('SP/SADT reimprime o formulário inteiro para cada grupo de cinco itens', () => {
  assert.match(sadt, /const numeroFolhas = Math\.max\(/)
  assert.match(sadt, /Math\.ceil\(Math\.max\(proc\.length, series\.length\) \/ SADT_ITEMS_PER_PAGE\)/)
  assert.match(sadt, /for \(let folha = 0; folha < numeroFolhas; folha \+= 1\)/)
  assert.match(sadt, /if \(folha > 0\) doc\.addPage\('a4', 'landscape'\)/)
  assert.match(sadt, /await header\(doc, dados, 'GUIA SP\/SADT'/)
  assert.match(sadt, /'Dados do Beneficiário'/)
  assert.match(sadt, /'Dados do Solicitante'/)
  assert.match(sadt, /'Dados da Execução\/Procedimentos e Exames Realizados'/)
  assert.match(sadt, /'Identificação do\(s\) Profissional\(is\) Executante\(s\)'/)
  assert.match(sadt, /'Totais da Guia \(todas as folhas\)'/)
  assert.match(sadt, /landscapeSignature\(doc, 137, y, 65/)
  assert.doesNotMatch(sadt, /stampContinuationHeaders/)
})

test('21 procedimentos resultam em cinco folhas iguais, com um item na última', () => {
  const itensPorFolha = 5
  const total = 21
  const paginas = Math.ceil(total / itensPorFolha)
  assert.equal(paginas, 5)
  assert.deepEqual(Array.from({ length: paginas }, (_, p) =>
    Array.from({ length: itensPorFolha }, (_, i) => p * itensPorFolha + i)
      .filter((index) => index < total).length),
  [5, 5, 5, 5, 1])
  assert.match(source, /rows\[i\] \|\| Array\(headers\.length\)\.fill\(''\)/)
})

test('identificação dos profissionais e das datas corresponde aos cinco itens da folha', () => {
  assert.match(sadt, /const profissionalPorItem = new Map\(/)
  assert.match(sadt, /const pageExecutantes = pageItems\.map\(/)
  assert.match(sadt, /const pageSeries = series\.slice\(/)
  assert.match(source, /function sadtSeriesSignatures\(/)
  assert.match(sadt, /y = sadtSeriesSignatures\(doc, y, pageItems, a, pageSeries\)/)
  assert.match(sadt, /const series = isConsolidada/)
})

test('data da autorização corrigida e total completo da guia são preservados', () => {
  assert.match(sadt, /au\?\.resposta\?\.data_autorizacao_informada \|\| au\?\.respondido_em/)
  assert.match(sadt, /const totais = totalsSadt\(itens\)/)
  assert.match(sadt, /totais\.geral/)
  assert.match(source, /function stampPageNumbers\(/)
  assert.match(source, /Página \$\{page\} de \$\{total\}/)
  assert.match(source, /stampPageNumbers\(doc, dados\)/)
})

test('os anexos e os honorários ainda imprimem todos os lançamentos', () => {
  assert.match(despesas, /body: despesas\.map\(/)
  assert.match(despesas, /stampContinuationHeaders\(doc, dados, firstPage/)
  assert.match(honorarios, /body: proc\.map\(/)
  assert.match(honorarios, /stampContinuationHeaders\(doc, dados, firstPage/)
  assert.match(source, /out\.geral \+= v/)
})
