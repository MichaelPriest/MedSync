import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../src/pages/app/Relatorios.jsx', import.meta.url), 'utf8')
const obterDatas = source.match(/const obterDatasPagamento = \(conciliacao\) => \{([\s\S]*?)\n\}/)?.[1] || ''

test('relatório usa histórico e data_pagamento_realizada como fontes de data real', () => {
  assert.match(source, /const obterHistoricoPagamentoReal =/)
  assert.match(obterDatas, /obterHistoricoPagamentoReal\(conciliacao\)/)
  assert.match(obterDatas, /data_pagamento_realizada/)
})

test('previsão e data do demonstrativo não viram data real do relatório', () => {
  assert.doesNotMatch(obterDatas, /metadata\.demonstrativos_pagamento/)
  assert.doesNotMatch(obterDatas, /conciliacao\?\.data_pagamento(?:\s|\)|;)/)
  assert.match(source, /extrairPagamentosPorDemonstrativo\s*=\s*\(metadata, datasPagamentoReal = \[\]\)/)
})

test('múltiplos pagamentos usam valores do histórico sem rateio inventado', () => {
  assert.match(source, /historicoComValores/)
  assert.match(source, /origemData: 'historico_pagamentos'/)
  assert.match(source, /datasPagamentoReal\.length === 1 \? datasPagamentoReal : \[\]/)
  assert.match(source, /if \(datas\.length === 1\)/)
  assert.doesNotMatch(source, /datas\.forEach\(data => \{\s*const valorBruto = p\.valorPagoBruto/)
})

test('pagamento sem data real fica fora do relatório Pagamentos por Data', () => {
  assert.doesNotMatch(source, /Data real não registrada/)
  assert.doesNotMatch(source, /semDataReal:\s*true/)
  assert.doesNotMatch(source, /else if \(\(Number\(p\.valorPagoBruto\)/)
  assert.match(source, /const pagamentosPorDataFiltrados = pagamentosPorData\.filter\(item => \{\s*if \(!item\?\.data\) return false/)
})

test('pagamento sem data real não é tratado como data no gráfico', () => {
  assert.match(source, /dadosFiltrados\.forEach\(row => \{\s*if \(!row\.data\) return/)
})

test('data de emissão da nota fiscal é preservada na linha do pagamento por data', () => {
  assert.match(source, /dataEmissaoNotaFiscal: item\.dataEmissaoNotaFiscal \|\| null/)
})
