from pathlib import Path
import re

path = Path('src/pages/app/Relatorios.jsx')
text = path.read_text()

old = re.search(r"const obterDatasPagamento = \(conciliacao\) => \{.*?\n\}\n\n// =============================================\n// FUNÇÃO CORRIGIDA: extrairPagamentosPorDemonstrativo", text, re.S)
if not old:
    raise SystemExit('obterDatasPagamento block not found')
replacement = r'''const obterHistoricoPagamentoReal = (conciliacao) => {
  const historico = Array.isArray(conciliacao?.historico_pagamentos)
    ? conciliacao.historico_pagamentos
    : []

  return historico
    .map((item, index) => {
      const data = String(
        item?.data_pagamento_realizada ||
        item?.data_pagamento ||
        item?.data_recebimento ||
        item?.data ||
        ''
      ).trim()
      const valorBruto = Number(
        item?.valor_pago_bruto ??
        item?.valor_bruto ??
        item?.valor_pago ??
        item?.valor ??
        0
      ) || 0
      const valorTributos = Number(item?.valor_tributos ?? item?.tributos ?? 0) || 0
      const valorLiquidoInformado = Number(item?.valor_liquido ?? item?.valor_pago_liquido ?? 0) || 0
      const valorLiquido = valorLiquidoInformado > 0
        ? valorLiquidoInformado
        : Math.max(0, valorBruto - valorTributos)

      return {
        id: item?.id || `historico-${index}`,
        data,
        valorBruto,
        valorTributos,
        valorLiquido,
        origem: item?.origem || item?.tipo || 'historico_pagamentos'
      }
    })
    .filter(item => item.data)
}

const obterDatasPagamento = (conciliacao) => {
  const datasHistorico = obterHistoricoPagamentoReal(conciliacao)
    .map(item => item.data)
    .filter(Boolean)
  if (datasHistorico.length > 0) return [...new Set(datasHistorico)]

  const dataString = conciliacao?.data_pagamento_realizada
  if (dataString && typeof dataString === 'string') {
    return [...new Set(dataString.split(',').map(d => d.trim()).filter(Boolean))]
  }

  // data_pagamento é previsão. Demonstrativo é evidência documental, mas não
  // substitui o campo/histórico de recebimento real para este relatório.
  return []
}

// =============================================
// FUNÇÃO CORRIGIDA: extrairPagamentosPorDemonstrativo'''
text = text[:old.start()] + replacement + text[old.end():]

text = text.replace(
    'const extrairPagamentosPorDemonstrativo = (metadata) => {',
    'const extrairPagamentosPorDemonstrativo = (metadata, datasPagamentoReal = []) => {'
)
text = text.replace(
    "    const datasString = demo.data_pagamento_original || demo.data_pagamento || ''\n    const datas = datasString \n      ? datasString.split(',').map(d => d.trim()).filter(d => d && d.length > 0) \n      : []",
    "    const datas = [...new Set((datasPagamentoReal || []).map(d => String(d).trim()).filter(Boolean))]\n    const datasString = datas.join(', ')"
)
text = text.replace(
    '      const pagamentosPorDemonstrativo = extrairPagamentosPorDemonstrativo(metadata)\n      let valorPago = 0',
    '''      const historicoPagamentoReal = obterHistoricoPagamentoReal(c)
      const datasPagamentoReal = obterDatasPagamento(c)
      const pagamentosPorDemonstrativo = extrairPagamentosPorDemonstrativo(
        metadata,
        datasPagamentoReal.length === 1 ? datasPagamentoReal : []
      )
      let valorPago = 0'''
)
marker = '''      if (pagamentosPorDemonstrativo.length > 0) {
        pagamentosPorDemonstrativo.forEach(item => {'''
replacement_marker = '''      const historicoComValores = historicoPagamentoReal.filter(item => item.valorBruto > 0 || item.valorLiquido > 0)

      if (historicoComValores.length > 0) {
        historicoComValores.forEach(item => {
          valorPago += Number(item.valorLiquido) || 0
          valorPagoBruto += Number(item.valorBruto) || Number(item.valorLiquido) || 0
          pagamentosPorData.push({
            data: item.data,
            datas: [item.data],
            valorLiquido: Number(item.valorLiquido) || 0,
            valorBruto: Number(item.valorBruto) || Number(item.valorLiquido) || 0,
            valorTributos: Number(item.valorTributos) || 0,
            origemData: 'historico_pagamentos'
          })
        })
      } else if (pagamentosPorDemonstrativo.length > 0) {
        pagamentosPorDemonstrativo.forEach(item => {'''
if marker not in text:
    raise SystemExit('payment demonstrative branch not found')
text = text.replace(marker, replacement_marker, 1)
text = text.replace(
    'subtitle="Valores reais pagos em cada data, rateados entre as datas de pagamento do demonstrativo"',
    'subtitle="Valores recebidos agrupados exclusivamente pela data real registrada no histórico ou no recebimento"'
)
path.write_text(text)

test = Path('tests/paymentReportActualDate.test.mjs')
test.write_text(r'''import test from 'node:test'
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
  assert.match(source, /extrairPagamentosPorDemonstrativo\(metadata, datasPagamentoReal = \[\]\)/)
})

test('múltiplos pagamentos usam valores do histórico sem rateio inventado', () => {
  assert.match(source, /historicoComValores/)
  assert.match(source, /origemData: 'historico_pagamentos'/)
  assert.match(source, /datasPagamentoReal\.length === 1 \? datasPagamentoReal : \[\]/)
})
''')
