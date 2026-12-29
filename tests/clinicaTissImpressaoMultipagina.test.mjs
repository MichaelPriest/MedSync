import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { jsPDF } from 'jspdf'
import { composeOfficialPdf } from '../src/services/tiss/officialVectorPdf.js'
import { OFFICIAL_GUIDE_LAYOUTS as layouts } from '../src/services/tiss/officialGuideLayouts.js'
import {
  paginateOfficialProcedures, renderOfficialConsulta, renderOfficialSadt,
  renderOfficialHonorario, renderOfficialOutrasDespesas, officialGuideOrientation,
} from '../src/services/tiss/officialGuideRenderer.js'

const source = readFileSync(new URL('../src/services/clinicaTissPrintService.js', import.meta.url), 'utf8')
const asset = name => readFileSync(new URL('../public/tiss/oficial-202511/' + name, import.meta.url))
const options = {}
const vectorAsset = id => asset(id + '.pdf')
const fake = () => { const doc = ({
  pages: [[]], fontSize: 7, internal: { pageSize: { getWidth: () => 297, getHeight: () => 210 }, getCurrentPageInfo() { return { pageNumber: this.owner.pages.length } } },
  addPage() { this.pages.push([]) },
  addImage(bytes, type, x, y, w, h, alias) { this.pages.at(-1).push({ type, x, y, w, h, alias, bytes: bytes.length }) },
  setFontSize(size) { this.fontSize = size },
  setTextColor() {}, setFont() {},
  getTextWidth(text) { return text.length * this.fontSize * 25.4 / 72 * 0.53 },
  text(text, x, y, opts) { this.pages.at(-1).push({ text, x, y, size: this.fontSize, opts }) },
}); doc.internal.owner = doc; return doc }
const sample = (count = 1, type = 'SP_SADT') => ({
  guia: { tipo_guia: type, numero_guia_prestador: '000000000009', numero_guia_operadora: '12340001', campos_tiss: { consolidacaoAutorizacao: true }, created_at: '2026-12-20' },
  convenio: { nome: 'OPERADORA TESTE', registro_ans: '123456' },
  convenioUnidade: { codigo_prestador: '009999' },
  unidade: { nome: 'UNIDADE DEMONSTRAÇÃO', cnes: '1234567' },
  paciente: { nome: 'Paciente de Teste', nome_social: 'Nome Social Teste' },
  beneficiario: { numero_carteira: '000012340001', validade_carteira: '2027-12-31', atendimento_rn: false },
  atendimento: { data_entrada: '2026-12-20T14:00:00-03:00', tiss_indicador_acidente: '9', tiss_regime_atendimento: '01', tiss_tipo_consulta: '1', carater_atendimento: 'ELETIVO', indicacao_clinica: 'Observação fictícia para conferência.' },
  autorizacao: { senha_autorizacao: 'AB1234', validade_senha: '2027-01-05', resposta: { data_autorizacao_informada: '2026-12-10' } },
  profissional: { id: 'P', nome: 'Profissional de Teste', codigo_conselho_ans: '05', numero_conselho: '0012345', uf_conselho: 'SP', cbo: '251510' },
  itens: Array.from({ length: count }, (_, i) => ({
    id: 'item-' + i, sequencia: i + 1, descricao: 'PROCEDIMENTO TESTE ' + (i + 1),
    codigo_tabela: '22', codigo_procedimento: '84250950', data_execucao: '2026-12-20T14:00:00-03:00',
    quantidade: 1, valor_unitario: 140, valor_total: 140, reducao_acrescimo: 1,
    metadata: { hora_final: '14:59', quantidade_autorizada: 1 },
  })),
})
test('matrizes correspondem às páginas oficiais e capacidade real de cada bloco', () => {
  assert.equal(layouts.consulta.page, 469)
  assert.equal(layouts['sp-sadt'].page, 520)
  assert.equal(layouts.honorarios.page, 474)
  assert.equal(layouts['outras-despesas'].page, 409)
  assert.equal(layouts['sp-sadt'].executed.length, 5)
  assert.equal(layouts['sp-sadt'].professionals.length, 4)
  assert.equal(layouts['sp-sadt'].series.length, 10)
  assert.equal(layouts.honorarios.executed.length, 10)
  assert.equal(layouts.honorarios.professionals.length, 5)
  assert.equal(layouts['outras-despesas'].executed.length, 10)
  for (const l of Object.values(layouts)) assert.equal(asset(l.asset.replace(/\.png$/, '.pdf')).subarray(0, 5).toString(), '%PDF-')
})
test('paginação considera cinco procedimentos e quatro executantes sem omitir item', () => {
  const items = Array.from({ length: 21 }, (_, i) => i)
  assert.deepEqual(paginateOfficialProcedures(items, () => null, 5, 4).map(p => p.length), [5,5,5,5,1])
  const pages = paginateOfficialProcedures(items, () => ({ id: 'P' }), 5, 4)
  assert.deepEqual(pages.map(p => p.length), [4,4,4,4,4,1])
  assert.deepEqual(pages.flat().map(e => e.item), items)
})
test('SP/SADT reimprime o modelo completo e mantém todos os procedimentos e executantes', async () => {
  const doc = fake()
  await renderOfficialSadt(doc, sample(21), options)
  assert.equal(doc.pages.length, 6)
  assert.ok(doc.pages.every(p => p.length > 0 && !p.some(item => item.type === 'PNG')))
  const texts = doc.pages.flat().filter(t => t.text?.startsWith('PROCEDIMENTO TESTE'))
  for (let i = 1; i <= 21; i++) assert.ok(texts.some(t => t.text === 'PROCEDIMENTO TESTE ' + i))
  assert.equal(doc.pages.flat().filter(t => t.text === 'Profissional de Teste').length, 21 + 6)
})
test('honorários e despesas reimprimem formulários com os respectivos limites', async () => {
  const d = sample(11, 'HONORARIO_INDIVIDUAL')
  const doc = fake()
  await renderOfficialHonorario(doc, d, options)
  assert.equal(doc.pages.length, 3)
  assert.ok(doc.pages.every(p => p.length > 0 && !p.some(item => item.type === 'PNG')))
  const expense = fake()
  const e = sample(21)
  e.itens = e.itens.map(i => ({ ...i, tipo_lancamento: 'outra_despesa', codigo_despesa: '02', codigo_tabela: '20', unidade_medida: '001' }))
  await renderOfficialOutrasDespesas(expense, e, options)
  assert.equal(expense.pages.length, 4)
  assert.ok(expense.pages.slice(1).every(p => p.length > 0 && !p.some(item => item.type === 'PNG')))
  for (let i = 1; i <= 21; i++) assert.ok(expense.pages.flat().some(t => t.text === 'PROCEDIMENTO TESTE ' + i))
})
test('campos mantêm dados ausentes em branco, sem alterar fonte e dentro do papel', async () => {
  const doc = fake()
  const d = sample(1, 'CONSULTA')
  d.autorizacao = null
  d.beneficiario = null
  const snapshot = JSON.stringify(d)
  await renderOfficialConsulta(doc, d, options)
  const sadt = fake()
  await renderOfficialSadt(sadt, d, options)
  assert.equal(sadt.pages.length, 1)
  assert.equal(JSON.stringify(d), snapshot)
  assert.ok(!doc.pages[0].some(item => item.type === 'PNG'))
  for (const item of doc.pages.flat()) {
    assert.ok(item.x >= 0 && item.x <= 297)
    assert.ok(item.y >= 0 && item.y <= 210)
  }
  assert.match(source, /const orientation = officialGuideOrientation\(dados.guia.tipo_guia\)/)
  assert.match(source, /const orientacaoInicial = officialGuideOrientation\(dadosGuias\[0\]\.guia.tipo_guia\)/)
  assert.equal(officialGuideOrientation('CONSULTA'), 'portrait')
  assert.equal(officialGuideOrientation('HONORARIO_INDIVIDUAL'), 'portrait')
  assert.equal(officialGuideOrientation('SP_SADT'), 'landscape')
  assert.match(source, /stampPageNumbers\(doc, dados\)/)
})

test('PDF real jsPDF combina matrizes A4 retrato e paisagem', async () => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true })
  const d = sample(1, 'CONSULTA')
  await renderOfficialConsulta(doc, d, options)
  doc.addPage('a4', 'landscape')
  await renderOfficialSadt(doc, sample(4), options)
  doc.addPage('a4', 'portrait')
  await renderOfficialHonorario(doc, sample(4, 'HONORARIO_INDIVIDUAL'), options)
  const expenses = sample(3)
  expenses.itens = expenses.itens.map(i => ({
    ...i, tipo_lancamento: 'outra_despesa', codigo_despesa: '02', codigo_tabela: '20',
    unidade_medida: '001', metadata: { ...i.metadata, registro_anvisa: '123456789012345', referencia_fabricante: 'REFERENCIA TESTE' },
  }))
  await renderOfficialOutrasDespesas(doc, expenses, options)
  const bytes = await composeOfficialPdf(doc, vectorAsset)
  assert.equal(doc.getNumberOfPages(), 4)
  assert.ok(bytes.length > 100000)
  assert.equal(new TextDecoder().decode(bytes.slice(0, 5)), '%PDF-')
  for (let index = 1; index <= 4; index += 1) {
    doc.setPage(index)
    const portrait = index === 1 || index === 3
    assert.ok(Math.abs(doc.internal.pageSize.getWidth() - (portrait ? 210 : 297)) < 0.1)
    assert.ok(Math.abs(doc.internal.pageSize.getHeight() - (portrait ? 297 : 210)) < 0.1)
  }
  if (process.env.TISS_SAMPLE_PDF) {
    for (let index = 1; index <= 4; index += 1) {
      doc.setPage(index); doc.setFontSize(6); doc.text('EXEMPLO - DADOS FICTÍCIOS', 8, doc.internal.pageSize.getHeight() - 5)
    }
    writeFileSync(process.env.TISS_SAMPLE_PDF, await composeOfficialPdf(doc, vectorAsset))
  }
})

test('continuações de consulta e honorários permanecem retrato no lote misto', async () => {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  await renderOfficialConsulta(doc, sample(2, 'CONSULTA'), options)
  doc.addPage('a4', 'landscape')
  await renderOfficialSadt(doc, sample(4), options)
  doc.addPage('a4', 'portrait')
  await renderOfficialHonorario(doc, sample(11, 'HONORARIO_INDIVIDUAL'), options)
  assert.equal(doc.getNumberOfPages(), 6)
  for (let i = 1; i <= 6; i++) {
    doc.setPage(i)
    assert.equal(doc.internal.pageSize.getWidth() < doc.internal.pageSize.getHeight(), i !== 3)
  }
  await composeOfficialPdf(doc, vectorAsset)
})
