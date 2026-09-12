import fs from 'node:fs'

function replaceRequired(source, oldValue, newValue, label) {
  if (!source.includes(oldValue)) throw new Error(`Âncora ausente: ${label}`)
  return source.replace(oldValue, newValue)
}

let header = fs.readFileSync('src/components/layout/AppHeader.jsx', 'utf8')
header = replaceRequired(
  header,
  '{/* Seletor de Unidade - Apenas para clientes */}\n          {!isSystemAdmin && unidades.length > 0 && (',
  '{/* Seletor de Unidade - disponível sempre que houver contexto de unidades */}\n          {unidades.length > 0 && (',
  'seletor unidade topbar'
)
fs.writeFileSync('src/components/layout/AppHeader.jsx', header)

let report = fs.readFileSync('src/pages/app/Relatorios.jsx', 'utf8')

report = replaceRequired(
  report,
  "      const dataPrincipal = item.data\n      if (!dataPrincipal) return\n\n      const chave = `${dataPrincipal}|${item.lote || 'N/A'}|${item.numeroDemonstrativo || ''}`",
  "      const dataPrincipal = item.data || null\n      const chaveData = dataPrincipal || '__SEM_DATA_REAL__'\n\n      const chave = `${chaveData}|${item.lote || 'N/A'}|${item.numeroDemonstrativo || ''}`",
  'linha sem data real'
)

report = replaceRequired(
  report,
  "          data: dataPrincipal,\n          dataFormatada: formatarDataRelatorio(dataPrincipal),",
  "          data: dataPrincipal,\n          dataFormatada: dataPrincipal ? formatarDataRelatorio(dataPrincipal) : 'Data real não registrada',\n          semDataReal: !dataPrincipal,",
  'label data real ausente'
)

report = replaceRequired(
  report,
  "          notaFiscal: item.notaFiscal || 'N/A',\n          valorApresentado:",
  "          notaFiscal: item.notaFiscal || 'N/A',\n          dataEmissaoNotaFiscal: item.dataEmissaoNotaFiscal || null,\n          valorApresentado:",
  'data emissao NF na linha'
)

report = replaceRequired(
  report,
  "        if (item.status && !existente.status) {\n          existente.status = item.status\n        }",
  "        if (item.status && !existente.status) {\n          existente.status = item.status\n        }\n        if (!existente.dataEmissaoNotaFiscal && item.dataEmissaoNotaFiscal) {\n          existente.dataEmissaoNotaFiscal = item.dataEmissaoNotaFiscal\n        }",
  'preservar data emissao NF em duplicata'
)

report = replaceRequired(
  report,
  "    return Array.from(chavesUnicas.values())\n      .sort((a, b) => a.data.localeCompare(b.data))",
  "    return Array.from(chavesUnicas.values())\n      .sort((a, b) => {\n        if (!a.data && !b.data) return 0\n        if (!a.data) return 1\n        if (!b.data) return -1\n        return a.data.localeCompare(b.data)\n      })",
  'ordenacao segura sem data'
)

report = replaceRequired(
  report,
  "    dadosFiltrados.forEach(row => {\n      if (!mapa[row.data]) {",
  "    dadosFiltrados.forEach(row => {\n      if (!row.data) return\n      if (!mapa[row.data]) {",
  'grafico ignora sem data'
)

const fallbackMarker = `          } else if (p.pagamentoReal) {
            const datas = [...new Set(p.pagamentoReal.split(',').map(d => d.trim()).filter(Boolean))]
            // Sem histórico por pagamento, só é seguro atribuir o valor quando existe
            // exatamente uma data real. Com múltiplas datas, não inventamos rateio.
            if (datas.length === 1) {`
if (!report.includes(fallbackMarker)) throw new Error('Âncora ausente: fallback pagamentoReal')

const blockEnd = `              totalTributosNFGeral += tributosNF
            }
          }
        })`
if (!report.includes(blockEnd)) throw new Error('Âncora ausente: fim fallback pagamentos por data')
report = report.replace(blockEnd, `              totalTributosNFGeral += tributosNF
            }
          } else if ((Number(p.valorPagoBruto) || Number(p.valorPago) || 0) > 0) {
            // Há evidência de valor recebido, mas não há data real registrada.
            // Mantemos o lote visível sem transformar a previsão em pagamento realizado.
            const valorBruto = Number(p.valorPagoBruto) || Number(p.valorPago) || 0
            const tributosOperadora = Number(p.tributos) || 0
            const tributosNF = calcularTributoNF(valorBruto)
            pagamentosPorData.push({
              data: null,
              semDataReal: true,
              valorLiquido: Number(p.valorPago) || Math.max(0, valorBruto - tributosOperadora),
              valorBruto,
              valorTributos: tributosOperadora,
              tributosOperadora,
              tributosNF,
              valorLiquidoOperadora: Math.max(0, valorBruto - tributosOperadora),
              valorLiquidoNF: Math.max(0, valorBruto - tributosNF),
              convenio: p.convenio,
              lote: p.lote,
              qtdGuias: p.qtdGuias,
              unidade: p.unidade,
              notaFiscal: p.notaFiscal || 'N/A',
              dataEmissaoNotaFiscal: p.dataEmissaoNotaFiscal || null,
              valorApresentado: Number(p.valor) || 0,
              valorGlosado: Number(p.valorGlosado) || 0,
              numeroDemonstrativo: '',
              status: p.status || 'N/A'
            })
            totalBrutoGeral += valorBruto
            totalTributosOperadoraGeral += tributosOperadora
            totalTributosNFGeral += tributosNF
          }
        })`)

report = report.replace(
  "subtitle=\"Valores recebidos agrupados exclusivamente pela data real registrada no histórico ou no recebimento\"",
  "subtitle=\"Valores recebidos por data real; lotes pagos sem data efetiva permanecem visíveis como pendência de data\""
)

fs.writeFileSync('src/pages/app/Relatorios.jsx', report)

let test = fs.readFileSync('tests/paymentReportActualDate.test.mjs', 'utf8')
test += `\n\ntest('lote pago sem data real permanece visível sem usar previsão', () => {\n  assert.match(source, /Data real não registrada/)\n  assert.match(source, /semDataReal: true/)\n  assert.match(source, /data: null/)\n  assert.match(source, /Number\\(p\\.valorPagoBruto\\).*Number\\(p\\.valorPago\\)/)\n})\n\ntest('data de emissão da nota fiscal é preservada na linha do pagamento por data', () => {\n  assert.match(source, /dataEmissaoNotaFiscal: item\\.dataEmissaoNotaFiscal \\|\\| null/)\n})\n`
fs.writeFileSync('tests/paymentReportActualDate.test.mjs', test)

const topbarTest = `import test from 'node:test'\nimport assert from 'node:assert/strict'\nimport fs from 'node:fs'\n\nconst source = fs.readFileSync(new URL('../src/components/layout/AppHeader.jsx', import.meta.url), 'utf8')\n\ntest('seletor de unidade aparece sempre que houver unidades, inclusive para platform admin', () => {\n  assert.match(source, /\\{unidades\\.length > 0 && \\(/)\n  assert.doesNotMatch(source, /!isSystemAdmin && unidades\\.length > 0/)\n})\n`
fs.writeFileSync('tests/topbarUnitSelector.test.mjs', topbarTest)
