import fs from 'node:fs'

const replaceRequired = (source, before, after, label) => {
  if (!source.includes(before)) throw new Error(`Trecho não encontrado: ${label}`)
  return source.replace(before, after)
}

const pagamentoPath = 'src/utils/pagamentoPorData.js'
let pagamento = fs.readFileSync(pagamentoPath, 'utf8')
pagamento = replaceRequired(
  pagamento,
  `      valorTributos,\n      valorLiberadoDeclarado,\n      arquivo: demo?.arquivo || '',`,
  `      valorTributos,\n      valorLiberadoDeclarado,\n      debitosCreditos: Array.isArray(demo?.debitos_creditos)\n        ? demo.debitos_creditos\n        : Array.isArray(demo?.debitosCreditos) ? demo.debitosCreditos : [],\n      registroANS: String(demo?.registro_ans || demo?.registroANS || metadata?.registro_ans || metadata?.registroANS || '').trim(),\n      arquivo: demo?.arquivo || '',`,
  'pagamentoPorData: auditoria tributária'
)
fs.writeFileSync(pagamentoPath, pagamento)

const relPath = 'src/pages/app/Relatorios.jsx'
let rel = fs.readFileSync(relPath, 'utf8')

rel = replaceRequired(
  rel,
  `import { extrairPagamentosPorDemonstrativo } from '../../utils/pagamentoPorData'`,
  `import { extrairPagamentosPorDemonstrativo } from '../../utils/pagamentoPorData'\nimport { normalizarRetencoesDuplicadasOperadora } from '../../utils/retencaoOperadora'`,
  'Relatorios: import normalização'
)

rel = replaceRequired(
  rel,
  `            valorTributos: valorTributosXml,\n            numeroDemonstrativo: item.numeroDemonstrativo || '',`,
  `            valorTributos: valorTributosXml,\n            debitosCreditos: item.debitosCreditos || [],\n            registroANS: item.registroANS || '',\n            unidadeId: c.unidade_id || '',\n            numeroDemonstrativo: item.numeroDemonstrativo || '',`,
  'Relatorios: propagar assinatura no relatório detalhado'
)

rel = replaceRequired(
  rel,
  `                valorTributos: item.valorTributos || 0,\n                tributosOperadora: tributosOperadora,\n                tributosNF: tributosNF,`,
  `                valorTributos: item.valorTributos || 0,\n                debitosCreditos: item.debitosCreditos || [],\n                registroANS: item.registroANS || '',\n                unidadeId: item.unidadeId || p.unidadeId || '',\n                tributosOperadora: tributosOperadora,\n                tributosNF: tributosNF,`,
  'Relatorios: propagar assinatura em pagamentos por data'
)

rel = replaceRequired(
  rel,
  `        const pagamentosPorDataFiltrados = pagamentosPorData.filter(item => {\n          if (!item?.data) return false\n          if (!dataRecebimentoInicio && !dataRecebimentoFim) return true\n          return dataDentroPeriodo(item.data, dataRecebimentoInicio || null, dataRecebimentoFim || null)\n        })\n        const totaisPeriodo = pagamentosPorDataFiltrados.reduce((acc, item) => {\n          acc.totalBrutoGeral += Number(item.valorBruto) || 0\n          acc.totalTributosOperadoraGeral += Number(item.tributosOperadora ?? item.valorTributos) || 0\n          acc.totalTributosNFGeral += Number(item.tributosNF) || 0\n          return acc\n        }, { totalBrutoGeral: 0, totalTributosOperadoraGeral: 0, totalTributosNFGeral: 0 })\n        processedData = { pagamentosPorData: pagamentosPorDataFiltrados, ...totaisPeriodo }`,
  `        const pagamentosPorDataFiltradosBase = pagamentosPorData.filter(item => {\n          if (!item?.data) return false\n          if (!dataRecebimentoInicio && !dataRecebimentoFim) return true\n          return dataDentroPeriodo(item.data, dataRecebimentoInicio || null, dataRecebimentoFim || null)\n        })\n        const pagamentosPorDataFiltrados = normalizarRetencoesDuplicadasOperadora(pagamentosPorDataFiltradosBase)\n        const totaisPeriodo = pagamentosPorDataFiltrados.reduce((acc, item) => {\n          acc.totalBrutoGeral += Number(item.valorBruto) || 0\n          acc.totalTributosOperadoraXmlGeral += Number(item.tributosXml ?? item.valorTributos) || 0\n          acc.totalTributosOperadoraGeral += Number(item.tributosConsiderados ?? item.valorTributos) || 0\n          acc.totalTributosNFGeral += Number(item.tributosNF) || 0\n          acc.impactoDivergencias += Number(item.impactoNormalizacao) || 0\n          if (item.divergenciaOperadora) acc.qtdDivergencias += 1\n          return acc\n        }, { totalBrutoGeral: 0, totalTributosOperadoraXmlGeral: 0, totalTributosOperadoraGeral: 0, totalTributosNFGeral: 0, impactoDivergencias: 0, qtdDivergencias: 0 })\n        processedData = { pagamentosPorData: pagamentosPorDataFiltrados, ...totaisPeriodo }`,
  'Relatorios: normalizar retenções antes dos totais'
)

rel = replaceRequired(
  rel,
  `        const tributosOperadora = Number(item.valorTributos) || 0\n        const tributosNF = calcularTributoNF(valorBruto)\n        const valorLiquidoOperadora = Math.max(0, valorBruto - tributosOperadora)`,
  `        const tributosOperadoraXml = Number(item.tributosXml ?? item.valorTributos) || 0\n        const tributosOperadora = Number(item.tributosConsiderados ?? item.valorTributos) || 0\n        const tributosNF = calcularTributoNF(valorBruto)\n        const valorLiquidoOperadora = Number(item.valorLiquidoConsiderado ?? Math.max(0, valorBruto - tributosOperadora)) || 0`,
  'Relatorios: usar tributo considerado na tabela'
)

rel = replaceRequired(
  rel,
  `          tributosOperadora: tributosOperadora,\n          tributosNF: tributosNF,\n          valorLiquidoOperadora: valorLiquidoOperadora,`,
  `          tributosOperadoraXml: tributosOperadoraXml,\n          tributosOperadora: tributosOperadora,\n          tributosNF: tributosNF,\n          valorLiquidoOperadora: valorLiquidoOperadora,\n          divergenciaOperadora: Boolean(item.divergenciaOperadora),\n          tipoDivergencia: item.tipoDivergencia || '',\n          demonstrativoReferencia: item.demonstrativoReferencia || '',\n          impactoNormalizacao: Number(item.impactoNormalizacao) || 0,\n          situacaoRetencao: item.divergenciaOperadora ? 'Divergência da operadora' : 'Normal',`,
  'Relatorios: campos auditáveis na tabela'
)

rel = replaceRequired(
  rel,
  `          existente.tributosNF = calcularTributoNF(novoBruto)\n          existente.tributosOperadora += Number(item.valorTributos) || 0\n          existente.valorLiquidoOperadora = Math.max(0, existente.valorBruto - existente.tributosOperadora)`,
  `          existente.tributosNF = calcularTributoNF(novoBruto)\n          existente.tributosOperadoraXml += Number(item.tributosXml ?? item.valorTributos) || 0\n          existente.tributosOperadora += Number(item.tributosConsiderados ?? item.valorTributos) || 0\n          existente.valorLiquidoOperadora = Math.max(0, existente.valorBruto - existente.tributosOperadora)\n          if (item.divergenciaOperadora) {\n            existente.divergenciaOperadora = true\n            existente.tipoDivergencia = item.tipoDivergencia || existente.tipoDivergencia\n            existente.demonstrativoReferencia = item.demonstrativoReferencia || existente.demonstrativoReferencia\n            existente.impactoNormalizacao += Number(item.impactoNormalizacao) || 0\n            existente.situacaoRetencao = 'Divergência da operadora'\n          }`,
  'Relatorios: consolidar auditoria na chave existente'
)

rel = replaceRequired(
  rel,
  `      totalTributosOperadora: acc.totalTributosOperadora + row.tributosOperadora,\n      totalTributosNF: acc.totalTributosNF + row.tributosNF,`,
  `      totalTributosOperadoraXml: acc.totalTributosOperadoraXml + row.tributosOperadoraXml,\n      totalTributosOperadora: acc.totalTributosOperadora + row.tributosOperadora,\n      totalTributosNF: acc.totalTributosNF + row.tributosNF,\n      impactoDivergencias: acc.impactoDivergencias + row.impactoNormalizacao,\n      qtdDivergencias: acc.qtdDivergencias + (row.divergenciaOperadora ? 1 : 0),`,
  'Relatorios: somar auditoria'
)

rel = replaceRequired(
  rel,
  `      totalTributosOperadora: 0,\n      totalTributosNF: 0,`,
  `      totalTributosOperadoraXml: 0,\n      totalTributosOperadora: 0,\n      totalTributosNF: 0,\n      impactoDivergencias: 0,\n      qtdDivergencias: 0,`,
  'Relatorios: iniciar totais auditáveis'
)

rel = replaceRequired(
  rel,
  `    {\n      key: 'tributosOperadora',\n      label: 'Tributos Operadora',\n      alinhamento: 'right',\n      formatter: (v) => Number(v) > 0 ? \`- \${formatarMoedaSeguro(v)}\` : 'R$ 0,00'\n    },`,
  `    {\n      key: 'tributosOperadoraXml',\n      label: 'Tributos XML',\n      alinhamento: 'right',\n      formatter: (v) => Number(v) > 0 ? \`- \${formatarMoedaSeguro(v)}\` : 'R$ 0,00'\n    },\n    {\n      key: 'tributosOperadora',\n      label: 'Tributos Considerados',\n      alinhamento: 'right',\n      formatter: (v) => Number(v) > 0 ? \`- \${formatarMoedaSeguro(v)}\` : 'R$ 0,00'\n    },\n    {\n      key: 'situacaoRetencao',\n      label: 'Situação Retenção',\n      alinhamento: 'center',\n      formatter: (v, row) => row.divergenciaOperadora ? (\n        <CustomTooltip content={\`Retenção repetida no XML. Original preservado; consolidado referencia o demonstrativo \${row.demonstrativoReferencia || 'anterior'}. Impacto evitado: \${formatarMoedaSeguro(row.impactoNormalizacao)}\`}>\n          <span className=\"inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800\"><AlertTriangle className=\"h-3 w-3\" /> Divergência</span>\n        </CustomTooltip>\n      ) : <span className=\"inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-700\"><CheckCircle className=\"h-3 w-3\" /> Normal</span>\n    },`,
  'Relatorios: colunas auditoria'
)

rel = replaceRequired(
  rel,
  `      {/* Cards de resumo */}\n      <div className=\"mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-7\">`,
  `      {totais.qtdDivergencias > 0 && (\n        <div className=\"mb-5 rounded-xl border border-amber-200 bg-amber-50 p-4\">\n          <div className=\"flex items-start gap-3\">\n            <AlertTriangle className=\"mt-0.5 h-5 w-5 shrink-0 text-amber-600\" />\n            <div>\n              <p className=\"font-semibold text-amber-900\">Divergências de retenção informadas pela operadora</p>\n              <p className=\"mt-1 text-sm text-amber-800\">{totais.qtdDivergencias} demonstrativo(s) repetem retenções já informadas em outro demonstrativo. O XML original foi preservado e o consolidado evitou somar novamente {formatarMoedaSeguro(totais.impactoDivergencias)}.</p>\n            </div>\n          </div>\n        </div>\n      )}\n\n      {/* Cards de resumo */}\n      <div className=\"mb-6 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-8\">`,
  'Relatorios: banner divergência'
)

rel = replaceRequired(
  rel,
  `        <KpiCard\n          title=\"Tributos Operadora\"\n          value={\`- \${formatarMoedaSeguro(totais.totalTributosOperadora)}\`}\n          icon={Receipt}\n          color=\"red\"\n        />`,
  `        <KpiCard\n          title=\"Tributos XML\"\n          value={\`- \${formatarMoedaSeguro(totais.totalTributosOperadoraXml)}\`}\n          icon={Receipt}\n          color=\"red\"\n          tooltip=\"Valor documental exatamente como informado nos XMLs\"\n        />\n        <KpiCard\n          title=\"Tributos Considerados\"\n          value={\`- \${formatarMoedaSeguro(totais.totalTributosOperadora)}\`}\n          icon={Receipt}\n          color=\"orange\"\n          tooltip=\"Valor usado no consolidado após tratamento auditável de repetição\"\n        />\n        <KpiCard\n          title=\"Divergências\"\n          value={totais.qtdDivergencias}\n          icon={AlertTriangle}\n          color=\"yellow\"\n          tooltip={totais.qtdDivergencias > 0 ? \`Impacto evitado: \${formatarMoedaSeguro(totais.impactoDivergencias)}\` : 'Nenhuma divergência detectada'}\n        />`,
  'Relatorios: cards auditoria'
)

rel = replaceRequired(
  rel,
  `          tributosOperadora: \`- \${formatarMoedaSeguro(totais.totalTributosOperadora)}\`,\n          tributosNF:`,
  `          tributosOperadoraXml: \`- \${formatarMoedaSeguro(totais.totalTributosOperadoraXml)}\`,\n          tributosOperadora: \`- \${formatarMoedaSeguro(totais.totalTributosOperadora)}\`,\n          tributosNF:`,
  'Relatorios: totalizador tributos XML'
)

fs.writeFileSync(relPath, rel)
console.log('Patch de retenções aplicado com sucesso.')
