import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const page = read('src/pages/app/clinica/LotesClinicaTiss.jsx')
const print = read('src/services/clinicaTissPrintService.js')

const batch = print.slice(print.indexOf('export async function gerarGuiasLoteTissPdfClinica('),
  print.indexOf('export async function gerarGuiaTissPdfClinica('))

test('lotes TISS mostram botão de impressão na listagem e nos detalhes', () => {
  assert.match(page, /header:'Impressão'/)
  assert.match(page, /title="Imprimir todas as guias do lote"[^\n]+imprimirGuiasDoLote\(lote\)/)
  assert.match(page, /Imprimir todas as guias/)
  assert.match(page, /onClick=\{\(evento\) => \{\s*evento\.stopPropagation\(\)/)
  assert.match(page, /imprimirGuiasDoLote\(loteSelecionado\)/)
  assert.match(page, /Boolean\(imprimindoLoteId\)/)
})

test('impressão de lote carrega exatamente os vínculos da organização sem mutações', () => {
  assert.match(batch, /\.from\('clinica_lote_guias'\)/)
  assert.match(batch, /\.eq\('tenant_id', tenantId\)/)
  assert.match(batch, /\.eq\('lote_id', loteId\)/)
  assert.match(batch, /guia_id/)
  assert.match(batch, /carregarGuiaImpressaoClinica\(\{ tenantId, guiaId \}\)/)
  assert.match(batch, /ids\.length > 100/)
  assert.match(batch, /dadosGuias\.length !== ids\.length/)
  assert.doesNotMatch(batch, /\.update\(|\.delete\(|\.insert\(/)
})

test('gera PDF único, várias guias e folhas adicionais, sem perder itens', () => {
  assert.match(batch, /const doc = new jsPDF/)
  assert.match(batch, /for \(let index = 0; index < dadosGuias\.length; index \+= 1\)/)
  assert.match(batch, /if \(index > 0\) doc\.addPage\('a4', orientacao\)/)
  assert.match(batch, /await renderSadt\(doc, dados\)/)
  assert.match(batch, /await renderOutrasDespesas\(doc, dados\)/)
  assert.match(batch, /await renderConsulta\(doc, dados\)/)
  assert.match(batch, /await renderHonorario\(doc, dados\)/)
  assert.match(batch, /doc\.getNumberOfPages\(\)/)
  assert.match(batch, /Página \$\{page - grupo\.primeiraPagina \+ 1\} de \$\{grupo\.ultimaPagina - grupo\.primeiraPagina \+ 1\}/)
})

test('impressão abre janela no clique, oferece PDF quando popup é bloqueado', () => {
  assert.match(page, /const janela = window\.open\('', '_blank'\)/)
  assert.match(page, /gerarGuiasLoteTissPdfClinica\(\{/)
  assert.match(page, /if \(janela && !janela\.closed\) janela\.close\(\)/)
  assert.match(batch, /doc\.autoPrint\(\)/)
  assert.match(batch, /const url = officialPdfUrl\(bytes\)/)
  assert.match(batch, /if \(!popup\) \{[\s\S]*?downloadOfficialPdf\(bytes, fileName\)/)
})
