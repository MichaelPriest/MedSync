import fs from 'node:fs'

const path = 'src/pages/app/Relatorios.jsx'
let source = fs.readFileSync(path, 'utf8')

const replaceOnce = (from, to, label) => {
  const index = source.indexOf(from)
  if (index < 0) throw new Error(`Trecho não encontrado: ${label}`)
  if (source.indexOf(from, index + from.length) >= 0) throw new Error(`Trecho duplicado inesperado: ${label}`)
  source = source.slice(0, index) + to + source.slice(index + from.length)
}

replaceOnce(
  "import { deduplicarDemonstrativos, extrairNumeroDemonstrativo } from '../../utils/demonstrativoFinanceiro'",
  "import { extrairPagamentosPorDemonstrativo } from '../../utils/pagamentoPorData'",
  'import pagamento por data'
)

const inicioFuncao = source.indexOf('// FUNÇÃO CORRIGIDA: extrairPagamentosPorDemonstrativo')
const inicioComponentes = source.indexOf('// COMPONENTES DE FILTRO E SELETOR', inicioFuncao)
if (inicioFuncao < 0 || inicioComponentes < 0) throw new Error('Função local de demonstrativos não encontrada')
const separadorAntes = source.lastIndexOf('// =============================================', inicioFuncao)
const separadorComponentes = source.lastIndexOf('// =============================================', inicioComponentes)
if (separadorAntes < 0 || separadorComponentes < 0) throw new Error('Separadores da função não encontrados')
source = source.slice(0, separadorAntes) + source.slice(separadorComponentes)

replaceOnce(
`        const datas = obterDatasPagamento(c)
        if (datas.length === 0) return false`,
`        const pagamentosDemo = extrairPagamentosPorDemonstrativo(c.metadata || {})
        const datas = pagamentosDemo.length > 0
          ? [...new Set(pagamentosDemo.map(item => item.data).filter(Boolean))]
          : obterDatasPagamento(c)
        if (datas.length === 0) return false`,
  'filtro por data de recebimento'
)

replaceOnce(
`      const pagamentosPorDemonstrativo = extrairPagamentosPorDemonstrativo(
        metadata,
        datasPagamentoReal.length === 1 ? datasPagamentoReal : []
      )`,
`      const pagamentosPorDemonstrativo = extrairPagamentosPorDemonstrativo(metadata)`,
  'chamada dos demonstrativos'
)

const inicioPrioridade = source.indexOf('      if (historicoComValores.length > 0) {')
const inicioFallback = source.indexOf('      } else {\n        valorPagoBruto = Math.min', inicioPrioridade)
if (inicioPrioridade < 0 || inicioFallback < 0) throw new Error('Bloco de prioridade de pagamentos não encontrado')

const novoBlocoPrioridade = `      if (pagamentosPorDemonstrativo.length > 0) {
        pagamentosPorDemonstrativo.forEach(item => {
          // O demonstrativo detalhado é a fonte primária para o relatório por data:
          // cada movimento mantém sua própria data e seus próprios valores.
          const valorBrutoXml = Number(item.valorBruto) || 0
          const valorTributosXml = Number(item.valorTributos) || 0
          const valorLiquidoXml = Number(item.valorLiquido) || Math.max(0, valorBrutoXml - valorTributosXml)

          valorPago += valorLiquidoXml
          valorPagoBruto += valorBrutoXml

          pagamentosPorData.push({
            data: item.data,
            datas: [item.data],
            valorLiquido: valorLiquidoXml,
            valorBruto: valorBrutoXml,
            valorTributos: valorTributosXml,
            numeroDemonstrativo: item.numeroDemonstrativo || '',
            valorInformado: Number(item.valorInformado) || 0,
            valorGlosa: Number(item.valorGlosa) || 0,
            status_calculado: item.status_calculado || '',
            arquivo: item.arquivo || '',
            totalGuias: Number(item.totalGuias) || Number(item.qtd_contas_original) || 0,
            origemData: 'demonstrativo_pagamento'
          })
        })
      } else if (historicoComValores.length > 0) {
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
`
source = source.slice(0, inicioPrioridade) + novoBlocoPrioridade + source.slice(inicioFallback)

const marcadorFallback = '        const datas = obterDatasPagamento(c)\n        if (datas.length > 0) {'
const depoisCalculoFallback = source.indexOf('        valorPago = Math.max(0, valorPagoBruto - tributos)')
const inicioRateio = source.indexOf(marcadorFallback, depoisCalculoFallback)
const fimRateio = source.indexOf('\n      }\n\n      const filtrarPorDataRecebimento', inicioRateio)
if (inicioRateio < 0 || fimRateio < 0) throw new Error('Rateio agregado de fallback não encontrado')

const novoFallback = `        const datas = obterDatasPagamento(c)
        // Sem um demonstrativo/histórico detalhado, só atribuímos o agregado quando
        // existe exatamente uma data real. Nunca dividimos um total entre datas.
        if (datas.length === 1 && valorPagoBruto > 0) {
          const data = datas[0].trim()
          pagamentosPorData.push({
            data,
            datas: [data],
            valorLiquido: valorPago,
            valorBruto: valorPagoBruto,
            valorTributos: tributos,
            origemData: 'conciliacao'
          })
        }`
source = source.slice(0, inicioRateio) + novoFallback + source.slice(fimRateio)

fs.writeFileSync(path, source)
console.log('Relatorios.jsx corrigido para valores por data do demonstrativo.')
