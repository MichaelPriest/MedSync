import fs from 'node:fs'

const relatoriosPath = 'src/pages/app/Relatorios.jsx'
const testPath = 'tests/paymentReportActualDate.test.mjs'

let source = fs.readFileSync(relatoriosPath, 'utf8')
let tests = fs.readFileSync(testPath, 'utf8')

const replaceRequired = (text, from, to, label) => {
  if (!text.includes(from)) throw new Error(`Âncora ausente: ${label}`)
  return text.replace(from, to)
}

source = replaceRequired(
  source,
  "    { id: 'pagamentos_por_data', title: 'Pagamentos por Data', description: 'Lista detalhada de todos os pagamentos com data, lote e nota fiscal', icon: Calendar, color: 'blue', badge: 'NOVO' },",
  "    { id: 'pagamentos_por_data', title: 'Pagamentos por Data', description: 'Somente pagamentos efetivamente recebidos, pela data real do recebimento', icon: Calendar, color: 'blue', badge: 'NOVO' },",
  'descrição do relatório por data'
)

source = replaceRequired(
  source,
  '    data.pagamentosPorData.forEach(item => {',
  '    data.pagamentosPorData.filter(item => Boolean(item?.data)).forEach(item => {',
  'proteção da tabela contra itens sem data real'
)

source = replaceRequired(
  source,
  "          dataFormatada: dataPrincipal ? formatarDataRelatorio(dataPrincipal) : 'Data real não registrada',\n          semDataReal: !dataPrincipal,",
  '          dataFormatada: formatarDataRelatorio(dataPrincipal),',
  'remoção do estado visual sem data real'
)

source = replaceRequired(
  source,
  '        subtitle="Valores recebidos por data real; lotes pagos sem data efetiva permanecem visíveis como pendência de data"',
  '        subtitle="Somente pagamentos efetivamente recebidos, organizados pela data real do recebimento"',
  'subtítulo do relatório por data'
)

const fallbackRegex = /\n          } else if \(\(Number\(p\.valorPagoBruto\) \|\| Number\(p\.valorPago\) \|\| 0\) > 0\) \{[\s\S]*?\n          }\n        \}\)/
if (!fallbackRegex.test(source)) throw new Error('Fallback de pagamento sem data real não encontrado')
source = source.replace(fallbackRegex, '\n          }\n        })')

source = replaceRequired(
  source,
  `        const pagamentosPorDataFiltrados = pagamentosPorData.filter(item => {\n          if (!dataRecebimentoInicio && !dataRecebimentoFim) return true`,
  `        const pagamentosPorDataFiltrados = pagamentosPorData.filter(item => {\n          if (!item?.data) return false\n          if (!dataRecebimentoInicio && !dataRecebimentoFim) return true`,
  'filtro final exige data real'
)

const oldTest = `test('lote pago sem data real permanece visível sem usar previsão', () => {\n  assert.match(source, /Data real não registrada/)\n  assert.match(source, /semDataReal: true/)\n  assert.match(source, /data: null/)\n  assert.match(source, /Number\\(p\\.valorPagoBruto\\).*Number\\(p\\.valorPago\\)/)\n})`

const newTest = `test('pagamento sem data real fica fora do relatório Pagamentos por Data', () => {\n  assert.doesNotMatch(source, /Data real não registrada/)\n  assert.doesNotMatch(source, /semDataReal:\\s*true/)\n  assert.doesNotMatch(source, /else if \\(\\(Number\\(p\\.valorPagoBruto\\)/)\n  assert.match(source, /const pagamentosPorDataFiltrados = pagamentosPorData\\.filter\\(item => \\{\\s*if \\(!item\\?\\.data\\) return false/)\n})`

tests = replaceRequired(tests, oldTest, newTest, 'teste de item sem data real')

fs.writeFileSync(relatoriosPath, source)
fs.writeFileSync(testPath, tests)
