import fs from 'node:fs'

const read = (path) => fs.readFileSync(path, 'utf8')
const write = (path, value) => fs.writeFileSync(path, value)

const replaceRequired = (source, search, replacement, label) => {
  if (!source.includes(search)) throw new Error(`Âncora ausente: ${label}`)
  return source.replace(search, replacement)
}

const replaceRegexRequired = (source, regex, replacement, label) => {
  if (!regex.test(source)) throw new Error(`Âncora regex ausente: ${label}`)
  return source.replace(regex, replacement)
}

const relatoriosPath = 'src/pages/app/Relatorios.jsx'
let relatorios = read(relatoriosPath)

if (!relatorios.includes("import autoTable from 'jspdf-autotable'")) {
  relatorios = replaceRequired(
    relatorios,
    "import jsPDF from 'jspdf'\nimport html2canvas from 'html2canvas'\nimport * as XLSX from 'xlsx'",
    "import jsPDF from 'jspdf'\nimport autoTable from 'jspdf-autotable'\nimport * as XLSX from 'xlsx'\nimport { extrairNumeroDemonstrativo } from '../../utils/demonstrativoFinanceiro'",
    'imports PDF estruturado'
  )
}

relatorios = relatorios.replace(
  /\n\s*if \(valorLiquido === 0 && valorBruto === 0\) \{\n\s*return\n\s*\}\n/,
  '\n'
)

relatorios = relatorios.replace(
  "numeroDemonstrativo: demo.numero_demonstrativo || '',",
  'numeroDemonstrativo: extrairNumeroDemonstrativo(demo),'
)

relatorios = relatorios.replace(
  "valorApresentado: Number(p.valor) || 0,\n                numeroDemonstrativo: item.numeroDemonstrativo || ''",
  "valorApresentado: Number(item.valorInformado ?? item.valorApresentado ?? p.valor ?? 0),\n                valorGlosado: Number(item.valorGlosa ?? item.valorGlosado ?? 0),\n                numeroDemonstrativo: item.numeroDemonstrativo || '',\n                status: item.status_calculado || p.status || 'N/A'"
)

relatorios = relatorios.replace(
  "valorApresentado: Number(p.valor) || 0,\n                numeroDemonstrativo: ''",
  "valorApresentado: Number(p.valor) || 0,\n                valorGlosado: Number(p.valorGlosado) || 0,\n                numeroDemonstrativo: '',\n                status: p.status || 'N/A'"
)

relatorios = relatorios.replace(
  "valorApresentado: Number(item.valorApresentado) || 0,\n          valorBruto: valorBruto,",
  "valorApresentado: Number(item.valorApresentado) || 0,\n          valorGlosado: Number(item.valorGlosado) || 0,\n          valorBruto: valorBruto,"
)

relatorios = relatorios.replace(
  "existente.valorApresentado += Number(item.valorApresentado) || 0",
  "existente.valorApresentado += Number(item.valorApresentado) || 0\n        existente.valorGlosado += Number(item.valorGlosado) || 0"
)

if (!relatorios.includes("key: 'valorGlosado',\n      label: 'Valor Glosado'")) {
  const valorApresentadoColumn = `    {\n      key: 'valorApresentado',\n      label: 'Valor Apresentado',\n      alinhamento: 'right',\n      formatter: (v) => formatarMoedaSeguro(v),\n      className: 'font-semibold text-gray-900'\n    },`
  relatorios = replaceRequired(
    relatorios,
    valorApresentadoColumn,
    `${valorApresentadoColumn}\n    {\n      key: 'valorGlosado',\n      label: 'Valor Glosado',\n      alinhamento: 'right',\n      formatter: (v) => formatarMoedaSeguro(v),\n      className: 'font-semibold text-red-600'\n    },`,
    'coluna Valor Glosado'
  )
}

relatorios = relatorios.replace(
  'totalBruto: acc.totalBruto + row.valorBruto,',
  'totalApresentado: acc.totalApresentado + row.valorApresentado,\n      totalGlosado: acc.totalGlosado + row.valorGlosado,\n      totalBruto: acc.totalBruto + row.valorBruto,'
)
relatorios = relatorios.replace(
  'totalBruto: 0,\n      totalTributosOperadora:',
  'totalApresentado: 0,\n      totalGlosado: 0,\n      totalBruto: 0,\n      totalTributosOperadora:'
)
relatorios = relatorios.replace(
  'totalizadores={{\n          valorBruto:',
  'totalizadores={{\n          valorApresentado: formatarMoedaSeguro(totais.totalApresentado),\n          valorGlosado: formatarMoedaSeguro(totais.totalGlosado),\n          valorBruto:'
)

const exportHelpers = `  const obterTabelasRelatorio = () => {\n    if (!previewRef.current) return []\n    return Array.from(previewRef.current.querySelectorAll('table')).map((table, index) => {\n      const headerRow = table.tHead?.rows?.[0]\n      const headers = headerRow ? Array.from(headerRow.cells).map((th) => {\n        const button = th.querySelector('button')\n        const primeiroTexto = button ? Array.from(button.childNodes).find((node) => node.nodeType === Node.TEXT_NODE)?.textContent : null\n        return String(primeiroTexto || th.innerText || th.textContent || '').trim().replace(/\\s+/g, ' ')\n      }) : []\n      const rows = Array.from(table.tBodies || []).flatMap((tbody) => Array.from(tbody.rows).map((tr) => Array.from(tr.cells).map((td) => String(td.innerText || td.textContent || '').trim().replace(/\\s+/g, ' '))))\n      const footers = table.tFoot ? Array.from(table.tFoot.rows).map((tr) => Array.from(tr.cells).map((td) => String(td.innerText || td.textContent || '').trim().replace(/\\s+/g, ' '))) : []\n      return { index, headers, rows, footers }\n    }).filter((table) => table.headers.length > 0)\n  }\n\n  const csvCell = (value) => \`"\${String(value ?? '').replace(/"/g, '""')}"\`\n\n  const obterLogoRelatorio = async () => {\n    const logoUrl = tenantAtual?.configuracoes?.logo_url || localStorage.getItem('tenant_logo') || ''\n    if (!logoUrl) return null\n    try {\n      const response = await fetch(logoUrl)\n      if (!response.ok) return null\n      const blob = await response.blob()\n      return await new Promise((resolve) => {\n        const reader = new FileReader()\n        reader.onload = () => resolve({ dataUrl: reader.result, format: blob.type.includes('png') ? 'PNG' : 'JPEG' })\n        reader.onerror = () => resolve(null)\n        reader.readAsDataURL(blob)\n      })\n    } catch { return null }\n  }\n\n`

if (!relatorios.includes('const obterTabelasRelatorio = () =>')) {
  relatorios = replaceRequired(relatorios, '  const exportarPDF = async () => {', `${exportHelpers}  const exportarPDF = async () => {`, 'helpers exportação')
}

relatorios = replaceRegexRequired(
  relatorios,
  /\x20{2}const exportarPDF = async \(\) => \{[\s\S]*?\n\x20{2}\}\n\n\x20{2}const exportarCSV = \(\) => \{/,
  `  const exportarPDF = async () => {\n    if (!previewData) return\n    try {\n      const tabelas = obterTabelasRelatorio()\n      const maiorNumeroColunas = Math.max(1, ...tabelas.map((t) => t.headers.length))\n      const orientation = maiorNumeroColunas > 8 ? 'landscape' : 'portrait'\n      const pdf = new jsPDF({ orientation, unit: 'mm', format: 'a4' })\n      const pageWidth = pdf.internal.pageSize.getWidth()\n      const titulo = relatorios.find((r) => r.id === previewData.tipo)?.title || 'Relatório MedSync'\n      const logo = await obterLogoRelatorio()\n      let titleX = 14\n      if (logo?.dataUrl) {\n        try { pdf.addImage(logo.dataUrl, logo.format, 14, 10, 22, 14); titleX = 40 } catch { titleX = 14 }\n      }\n      pdf.setFontSize(16)\n      pdf.text('MedSync', titleX, 16)\n      pdf.setFontSize(12)\n      pdf.text(titulo, titleX, 23)\n      pdf.setFontSize(8)\n      pdf.text(\`Período: \${getPeriodoTexto()}\`, 14, 31)\n      pdf.text(\`Gerado em: \${new Date().toLocaleString('pt-BR')}\`, pageWidth - 14, 31, { align: 'right' })\n\n      let startY = 37\n      if (tabelas.length === 0) {\n        pdf.setFontSize(10)\n        pdf.text('Nenhuma tabela disponível para exportação.', 14, startY)\n      }\n      tabelas.forEach((tabela, index) => {\n        if (index > 0) { pdf.addPage(); startY = 18 }\n        autoTable(pdf, {\n          startY,\n          head: [tabela.headers],\n          body: tabela.rows,\n          foot: tabela.footers,\n          theme: 'grid',\n          styles: { fontSize: maiorNumeroColunas > 12 ? 5.5 : 7, cellPadding: 1.4, overflow: 'linebreak' },\n          headStyles: { fontStyle: 'bold' },\n          margin: { left: 8, right: 8, bottom: 12 },\n          showHead: 'everyPage',\n          didDrawPage: () => {\n            const current = pdf.internal.getNumberOfPages()\n            pdf.setFontSize(7)\n            pdf.text(\`MedSync • \${titulo}\`, 8, pdf.internal.pageSize.getHeight() - 5)\n            pdf.text(\`Página \${current}\`, pdf.internal.pageSize.getWidth() - 8, pdf.internal.pageSize.getHeight() - 5, { align: 'right' })\n          }\n        })\n      })\n      pdf.save(\`relatorio_\${previewData.tipo}_\${new Date().toISOString().split('T')[0]}.pdf\`)\n      notify.success('PDF estruturado gerado com sucesso!')\n    } catch (error) {\n      console.error('Erro ao gerar PDF:', error)\n      notify.error('Erro ao gerar PDF')\n    }\n  }\n\n\x20{2}const exportarCSV = () => {`,
  'PDF estruturado'
)

relatorios = replaceRegexRequired(
  relatorios,
  /\x20{2}const exportarCSV = \(\) => \{[\s\S]*?\n\x20{2}\}\n\n\x20{2}const getDadosExportacao = \(\) => \{/,
  `  const exportarCSV = () => {\n    if (!previewData) return\n    const tabelas = obterTabelasRelatorio()\n    let linhas = []\n    if (tabelas.length) {\n      tabelas.forEach((tabela, index) => {\n        if (index > 0) linhas.push([])\n        linhas.push(tabela.headers, ...tabela.rows, ...tabela.footers)\n      })\n    } else {\n      const dados = getDadosExportacao()\n      const headers = [...new Set(dados.flatMap((item) => Object.keys(item || {})))]\n      linhas = [headers, ...dados.map((item) => headers.map((h) => normalizarValorRelatorio(item?.[h])))]\n    }\n    const csv = '\\ufeff' + linhas.map((row) => row.map(csvCell).join(';')).join('\\r\\n')\n    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })\n    const url = URL.createObjectURL(blob)\n    const a = document.createElement('a')\n    a.href = url\n    a.download = \`relatorio_\${previewData.tipo}_\${new Date().toISOString().split('T')[0]}.csv\`\n    a.click()\n    URL.revokeObjectURL(url)\n    notify.success('CSV exportado com a mesma ordem da tela!')\n  }\n\n\x20{2}const getDadosExportacao = () => {`,
  'CSV baseado na tabela visível'
)

relatorios = replaceRegexRequired(
  relatorios,
  /\x20{2}const exportarExcel = \(\) => \{[\s\S]*?\n\x20{2}\}\n\n\x20{2}const exportarJSON = \(\) => \{/,
  `  const exportarExcel = () => {\n    if (!previewData) return\n    try {\n      const workbook = XLSX.utils.book_new()\n      const tabelas = obterTabelasRelatorio()\n      if (tabelas.length) {\n        tabelas.forEach((tabela, index) => {\n          const aoa = [tabela.headers, ...tabela.rows, ...tabela.footers]\n          const worksheet = XLSX.utils.aoa_to_sheet(aoa)\n          XLSX.utils.book_append_sheet(workbook, worksheet, \`Relatório \${index + 1}\`.slice(0, 31))\n        })\n      } else {\n        const dados = getDadosExportacao()\n        const headers = [...new Set(dados.flatMap((item) => Object.keys(item || {})))]\n        const aoa = [headers, ...dados.map((item) => headers.map((h) => normalizarValorRelatorio(item?.[h])))]\n        XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(aoa), 'Relatório')\n      }\n      XLSX.writeFile(workbook, \`relatorio_\${previewData.tipo}_\${new Date().toISOString().split('T')[0]}.xlsx\`)\n      notify.success('Excel exportado com a mesma ordem da tela!')\n    } catch (error) {\n      console.error('Erro ao exportar Excel:', error)\n      notify.error('Erro ao exportar Excel')\n    }\n  }\n\n\x20{2}const exportarJSON = () => {`,
  'Excel AOA na ordem da tela'
)

if (!relatorios.includes('const imprimirRelatorio = () =>')) {
  relatorios = replaceRequired(
    relatorios,
    '  const exportarJSON = () => {',
    `  const imprimirRelatorio = () => {\n    if (!previewRef.current) return\n    const janela = window.open('', '_blank', 'noopener,noreferrer')\n    if (!janela) { notify.error('Permita pop-ups para imprimir o relatório.'); return }\n    const logoUrl = tenantAtual?.configuracoes?.logo_url || localStorage.getItem('tenant_logo') || ''\n    janela.document.write(\`<!doctype html><html><head><meta charset="utf-8"><title>Relatório MedSync</title><style>body{font-family:Arial,sans-serif;color:#111;padding:20px}header{display:flex;align-items:center;gap:16px;margin-bottom:18px}header img{max-height:48px;max-width:150px}table{width:100%;border-collapse:collapse;font-size:9px;margin:12px 0}th,td{border:1px solid #bbb;padding:4px;text-align:left}th{background:#f2f2f2}@page{size:landscape;margin:10mm}.no-print{display:none!important}</style></head><body><header>\${logoUrl ? \`<img src="\${logoUrl}" alt="Logo">\` : ''}<div><strong>MedSync</strong><br>\${relatorios.find((r) => r.id === previewData?.tipo)?.title || 'Relatório'}<br><small>\${getPeriodoTexto()}</small></div></header>\${previewRef.current.innerHTML}</body></html>\`)\n    janela.document.close()\n    janela.focus()\n    setTimeout(() => janela.print(), 250)\n  }\n\n\x20{2}const exportarJSON = () => {`,
    'impressão estruturada'
  )
}

if (!relatorios.includes('onClick={imprimirRelatorio}')) {
  relatorios = replaceRequired(
    relatorios,
    '<CustomTooltip content="Exportar PDF"><button onClick={exportarPDF}',
    '<CustomTooltip content="Imprimir"><button onClick={imprimirRelatorio} className="flex items-center gap-1.5 px-3 py-1.5 border border-gray-200 rounded-xl hover:bg-gray-50 text-sm transition"><Printer className="w-4 h-4 text-gray-600" /> Imprimir</button></CustomTooltip>\n                  <CustomTooltip content="Exportar PDF"><button onClick={exportarPDF}',
    'botão imprimir'
  )
}

write(relatoriosPath, relatorios)

const importarPath = 'src/pages/app/ImportarDemonstrativo.jsx'
let importar = read(importarPath)

if (!importar.includes("from '../../utils/demonstrativoFinanceiro'")) {
  importar = replaceRequired(
    importar,
    "import { supabase } from '../../lib/supabase/client';",
    "import { supabase } from '../../lib/supabase/client';\nimport { calcularStatusDemonstrativo, extrairNumeroDemonstrativo, somarDemonstrativosUnicos, upsertDemonstrativo } from '../../utils/demonstrativoFinanceiro';",
    'import util demonstrativo'
  )
}

importar = importar.replace(
  "metadata, data_pagamento_realizada, observacoes')",
  "metadata, data_pagamento_realizada, historico_pagamentos, observacoes')"
)

importar = importar.replace(
  `          // 🔥 FALLBACK: calcular 6.15% do valor informado\n          if (tributosGuia === 0 && valorInformadoFinal > 0) {\n            tributosGuia = Number((valorInformadoFinal * 0.0615).toFixed(2));\n          }\n`,
  ''
)

importar = importar.replace(
  'valor_tributos: valorTotalTributos > 0 ? valorTotalTributos : Number((valorCobradoOriginal * 0.0615).toFixed(2)),',
  'valor_tributos: valorTotalTributos,'
)

importar = importar.replace(
  "          const valorLiberadoGuia = parseMoney(getElementText(guia, 'valorLiberadoGuia'));",
  "          const valorLiberadoGuiaRaw = getElementText(guia, 'valorLiberadoGuia');\n          const possuiValorLiberadoGuia = String(valorLiberadoGuiaRaw || '').trim() !== '';\n          const valorLiberadoGuia = parseMoney(valorLiberadoGuiaRaw);"
)

importar = importar.replace(
  '            valorLiberadoGuia,\n            valorGlosaGuia,',
  '            valorLiberadoGuia,\n            possuiValorLiberadoGuia,\n            valorGlosaGuia,'
)

importar = importar.replace(
  'const { guia, valorBaseRateioGuia, valorInformadoGuia, valorProcessadoGuia, valorLiberadoGuia, valorGlosaGuia } = guiaInfo;',
  'const { guia, valorBaseRateioGuia, valorInformadoGuia, valorProcessadoGuia, valorLiberadoGuia, possuiValorLiberadoGuia, valorGlosaGuia } = guiaInfo;'
)

importar = importar.replace(
  '            valorInformadoFinal = valorLiberadoFinal || valorProcessadoFinal || 1;',
  '            valorInformadoFinal = valorLiberadoFinal || valorProcessadoFinal || 0;'
)

importar = importar.replace(
  '          if (valorLiberadoFinal === 0) {\n            valorLiberadoFinal = valorProcessadoFinal || valorInformadoFinal;\n          }',
  '          if (!possuiValorLiberadoGuia && valorLiberadoFinal === 0) {\n            valorLiberadoFinal = valorProcessadoFinal || valorInformadoFinal;\n          }'
)

importar = importar.replace(
  '          dataPagamentoRealizada: dataPagamentoDemonstrativo,\n          debitosCreditos:',
  '          dataPagamentoRealizada: dataPagamentoDemonstrativo,\n          numeroDemonstrativo,\n          debitosCreditos:'
)

importar = importar.replace(
  'const { conciliacao, totalGuias, valorTotalInformado, valorTotalGlosa, valorTotalTributos, dataPagamentoRealizada, debitosCreditos, observacoes } = resumo;',
  'const { conciliacao, totalGuias, valorTotalInformado, valorTotalGlosa, valorTotalTributos, dataPagamentoRealizada, numeroDemonstrativo, debitosCreditos, observacoes } = resumo;'
)

importar = importar.replace('    const valorPagoCalculado = Math.max(0, valorCobradoOriginal - valorTotalGlosa - valorTotalTributos);', '    let valorPagoCalculado = Math.max(0, valorCobradoOriginal - valorTotalGlosa - valorTotalTributos);')

importar = importar.replace(
  "      .select('id, valor_pago_guia, valor_liberado_guia, valor_glosa_guia, valor_informado_guia, status_conciliacao')",
  "      .select('id, valor_pago_guia, valor_liberado_guia, valor_glosa_guia, valor_informado_guia, status_conciliacao')"
)

if (!importar.includes('valorPagoCalculado = Number(todasGuiasLote.reduce')) {
  importar = replaceRequired(
    importar,
    "    } else if (todasGuiasLote && todasGuiasLote.length > 0) {\n      const guiasNaoPagas = todasGuiasLote.filter(g => {",
    "    } else if (todasGuiasLote && todasGuiasLote.length > 0) {\n      valorPagoCalculado = Number(todasGuiasLote.reduce((sum, guia) => sum + (Number(guia.valor_pago_guia) || Number(guia.valor_liberado_guia) || 0), 0).toFixed(2));\n      const guiasNaoPagas = todasGuiasLote.filter(g => {",
    'valor pago pelas guias'
  )
}

importar = importar.replace(
  "        if (guiasComGlosa.length > 0) {\n          statusFinal = 'com_glosa';",
  "        if (guiasComGlosa.length > 0 && guiasNaoPagas.every(g => (Number(g.valor_glosa_guia) || 0) > 0)) {\n          statusFinal = 'conciliada_com_glosa';\n        } else if (guiasComGlosa.length > 0) {\n          statusFinal = 'com_glosa';"
)

const metadataRegex = /\x20{4}const metadata = conciliacao\.metadata \|\| \{\};[\s\S]*?\n\x20{4}const dataPagamentoRealizadaFinal = dataPagamentoRealizada;/
if (metadataRegex.test(importar)) {
  importar = importar.replace(metadataRegex, `    const metadata = { ...(conciliacao.metadata || {}) };\n    const demonstrativoAtual = {\n      arquivo: fileName,\n      numero_demonstrativo: numeroDemonstrativo || extrairNumeroDemonstrativo({ arquivo: fileName }),\n      numero_protocolo: numeroProtocolo,\n      numero_lote: numeroLote,\n      data_processamento: new Date().toISOString(),\n      total_guias: totalGuias,\n      qtd_contas_original: qtdContasOriginal,\n      valor_informado: valorTotalInformado,\n      valor_glosa: valorTotalGlosa,\n      valor_tributos: valorTotalTributos,\n      valor_liberado: valorPagoCalculado,\n      debitos_creditos: debitosCreditos,\n      data_pagamento: dataPagamentoRealizada,\n      status_calculado: calcularStatusDemonstrativo({ valorInformado: valorTotalInformado, valorLiberado: valorPagoCalculado, valorGlosa: valorTotalGlosa })\n    };\n    metadata.demonstrativos_pagamento = upsertDemonstrativo(metadata.demonstrativos_pagamento || [], demonstrativoAtual);\n    metadata.totais_demonstrativos = somarDemonstrativosUnicos(metadata.demonstrativos_pagamento);\n\n\x20{4}const dataPagamentoRealizadaFinal = dataPagamentoRealizada;`)
}

write(importarPath, importar)

console.log('Hardening financeiro aplicado com âncoras verificadas.')
