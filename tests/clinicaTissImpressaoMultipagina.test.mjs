import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const service = readFileSync(
  new URL('../src/services/clinicaTissPrintService.js', import.meta.url),
  'utf8',
)

const sadt = service.slice(
  service.indexOf('async function renderSadt(doc, dados) {'),
  service.indexOf('async function renderOutrasDespesas(doc, dados) {'),
)
const despesas = service.slice(
  service.indexOf('async function renderOutrasDespesas(doc, dados) {'),
  service.indexOf('async function renderHonorario(doc, dados) {'),
)
const honorarios = service.slice(
  service.indexOf('async function renderHonorario(doc, dados) {'),
  service.indexOf('export async function gerarGuiaTissPdfClinica('),
)

test('SP/SADT imprime todos os procedimentos solicitados e executados, sem limite de cinco', () => {
  assert.doesNotMatch(sadt, /proc\.slice\(0,\s*5\)/)
  assert.match(sadt, /body: proc\.map\(\(i\) =>/)
  assert.equal((sadt.match(/body: proc\.map\(\(i\) =>/g) || []).length, 2)
  assert.doesNotMatch(sadt, /executantes\.slice\(0,\s*5\)/)
  assert.match(sadt, /body: executantes\.map\(/)
})

test('SP/SADT imprime todos os procedimentos em série, inclusive guia consolidada de 21 sessões', () => {
  assert.doesNotMatch(sadt, /procedimentos_serie\.slice\(0,\s*10\)/)
  assert.match(sadt, /const serieConsolidada = Boolean\(dados\.guia\?\.campos_tiss\?\.consolidacaoAutorizacao\)/)
  assert.match(sadt, /\? proc\.map\(\(item, index\) =>/)
  assert.match(sadt, /'57 - Assinatura do Beneficiário ou Responsável'/)
  assert.match(sadt, /y = doc\.lastAutoTable\.finalY \+ 1/)
})

test('paginação automática repete cabeçalhos e protege blocos fixos', () => {
  assert.match(service, /function ensurePageRoom\(/)
  assert.match(service, /doc\.addPage\('a4', orientation\)/)
  assert.match(service, /function stampContinuationHeaders\(/)
  assert.match(service, /function stampPageNumbers\(/)
  assert.match(service, /Página \$\{page\} de \$\{total\}/)
  assert.match(service, /stampPageNumbers\(doc, dados\)/)
  assert.match(sadt, /pageBreak: 'auto'/)
  assert.match(sadt, /showHead: 'everyPage'/)
  assert.match(sadt, /stampContinuationHeaders\(doc, dados, firstPage/)
  assert.match(sadt, /y = ensurePageRoom\(doc, y, 25\)/)
  assert.match(despesas, /stampContinuationHeaders\(doc, dados, firstPage/)
  assert.match(honorarios, /stampContinuationHeaders\(doc, dados, firstPage/)
})

test('impressão usa a data real informada da autorização, não apenas a data de registro', () => {
  assert.match(sadt, /au\?\.resposta\?\.data_autorizacao_informada \|\| au\?\.respondido_em/)
})

test('os valores do resumo consideram todos os itens da guia', () => {
  assert.match(sadt, /const t = totalsSadt\(itens\)/)
  assert.match(despesas, /body: despesas\.map\(/)
  assert.match(service, /const out = \{ procedimentos: 0, taxas: 0/)
  assert.match(service, /out\.geral \+= v/)
})
