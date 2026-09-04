import fs from 'node:fs'

const relatoriosPath = 'src/pages/app/Relatorios.jsx'
const importarPath = 'src/pages/app/ImportarDemonstrativo.jsx'

let relatorios = fs.readFileSync(relatoriosPath, 'utf8')
let importar = fs.readFileSync(importarPath, 'utf8')

const replaceOnce = (source, oldValue, newValue, label) => {
  const occurrences = source.split(oldValue).length - 1
  if (occurrences !== 1) throw new Error(`${label}: esperada 1 ocorrência, encontradas ${occurrences}`)
  return source.replace(oldValue, newValue)
}

const replaceFirstAfter = (source, anchor, oldValue, newValue, label) => {
  const anchorIndex = source.indexOf(anchor)
  if (anchorIndex < 0) throw new Error(`${label}: âncora não encontrada`)
  const targetIndex = source.indexOf(oldValue, anchorIndex)
  if (targetIndex < 0) throw new Error(`${label}: alvo não encontrado após a âncora`)
  return source.slice(0, targetIndex) + newValue + source.slice(targetIndex + oldValue.length)
}

relatorios = replaceOnce(
  relatorios,
  "import { extrairNumeroDemonstrativo } from '../../utils/demonstrativoFinanceiro'",
  "import { deduplicarDemonstrativos, extrairNumeroDemonstrativo } from '../../utils/demonstrativoFinanceiro'",
  'import deduplicarDemonstrativos'
)

const mapStart = '  const demonstrativosUnicos = new Map()'
const iterationMarker = '  demonstrativosUnicos.forEach((demo) => {'
const startIndex = relatorios.indexOf(mapStart)
const iterationIndex = relatorios.indexOf(iterationMarker, startIndex)
if (startIndex < 0 || iterationIndex < 0) throw new Error('Bloco local de deduplicação de demonstrativos não encontrado')

const canonicalBlock = `  const demonstrativosUnicos = deduplicarDemonstrativos(metadata.demonstrativos_pagamento).map((demo) => ({\n    ...demo,\n    data_pagamento_original: demo?.data_pagamento || '',\n    total_guias: Number(demo?.total_guias) || 0,\n    qtd_contas_original: Number(demo?.qtd_contas_original) || 0,\n    valor_informado: Number(demo?.valor_informado) || 0,\n    valor_glosa: Number(demo?.valor_glosa) || 0,\n    valor_tributos: Number(demo?.valor_tributos) || 0,\n    valor_liberado: demo?.valor_liberado === null || demo?.valor_liberado === undefined || demo?.valor_liberado === ''\n      ? null\n      : (Number(demo.valor_liberado) || 0)\n  }))\n\n`
relatorios = relatorios.slice(0, startIndex) + canonicalBlock + relatorios.slice(iterationIndex)

relatorios = replaceOnce(
  relatorios,
  "            status_calculado: item.status_calculado || '',\n            arquivo: item.arquivo || ''",
  "            status_calculado: item.status_calculado || '',\n            arquivo: item.arquivo || '',\n            totalGuias: Number(item.totalGuias) || Number(item.qtd_contas_original) || 0",
  'propagar totalGuias do demonstrativo'
)

relatorios = replaceFirstAfter(
  relatorios,
  'p.pagamentosPorData.forEach(item => {',
  '                qtdGuias: p.qtdGuias,\n                unidade: p.unidade,',
  '                qtdGuias: Number(item.totalGuias) || p.qtdGuias,\n                unidade: p.unidade,',
  'Qtd Guias por demonstrativo'
)

const oldTaxBlock = `    if (todosDebitosCreditos.length > 0) {\n      const totalDebitos = todosDebitosCreditos\n        .filter(d => d.indicador === 'D' || d.indicador === '1')\n        .reduce((sum, d) => sum + d.valor, 0);\n      \n      const totalCreditos = todosDebitosCreditos\n        .filter(d => d.indicador === 'C' || d.indicador === '2')\n        .reduce((sum, d) => sum + d.valor, 0);\n      \n      totalTributos = Math.max(0, totalDebitos - totalCreditos);\n    }`
const newTaxBlock = `    if (todosDebitosCreditos.length > 0) {\n      // Tributos da operadora são exclusivamente os códigos tributários TISS 01-06.\n      // Outros débitos/créditos (ex.: desconto financeiro tipo 07) não são impostos.\n      totalTributos = calcularTributosOperadora(todosDebitosCreditos).total;\n    }`
importar = replaceOnce(importar, oldTaxBlock, newTaxBlock, 'tributos do preview XML')

importar = replaceOnce(
  importar,
  '    dados.valorTotalLiquido = Number((totalInformadoLotes - totalGlosaLotes - totalTributos).toFixed(2));',
  '    dados.valorTotalLiquido = Number((Math.max(0, totalLiberadoLotes - totalTributos)).toFixed(2));',
  'líquido geral pelo valor liberado'
)

importar = replaceOnce(
  importar,
  '      valorLiquido: Number((totalInformadoLotes - totalGlosaLotes - totalTributos).toFixed(2))',
  '      valorLiquido: Number((Math.max(0, totalLiberadoLotes - totalTributos)).toFixed(2))',
  'líquido resumo pelo valor liberado'
)

importar = replaceOnce(
  importar,
  '    let valorPagoCalculado = Math.max(0, valorCobradoOriginal - valorTotalGlosa - valorTotalTributos);',
  '    let valorPagoCalculado = Number(Math.max(0, Number(valorTotalLiberado || 0)).toFixed(2));',
  'fallback valor_pago bruto/liberado'
)

fs.writeFileSync(relatoriosPath, relatorios)
fs.writeFileSync(importarPath, importar)
console.log('Consistência financeira aplicada em Relatorios.jsx e ImportarDemonstrativo.jsx')
