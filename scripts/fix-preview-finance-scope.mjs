import fs from 'node:fs'

const path = 'src/pages/app/ImportarDemonstrativo.jsx'
let source = fs.readFileSync(path, 'utf8')
const before = 'const { conciliacao, totalGuias, valorTotalInformado, valorTotalGlosa, valorTotalTributos, dataPagamentoRealizada, numeroDemonstrativo, debitosCreditos, observacoes } = resumo;'
const after = 'const { conciliacao, numeroProtocolo, numeroLote, totalGuias, valorTotalInformado, valorTotalGlosa, valorTotalTributos, dataPagamentoRealizada, numeroDemonstrativo, debitosCreditos, observacoes } = resumo;'
if (source.includes(before)) source = source.replace(before, after)
else if (!source.includes(after)) throw new Error('Âncora da desestruturação do resumo não encontrada.')

if (!source.includes('numero_protocolo: numeroProtocolo,') || !source.includes('numero_lote: numeroLote,')) {
  throw new Error('Metadata do demonstrativo não contém protocolo/lote esperados.')
}
fs.writeFileSync(path, source)
console.log('Escopo financeiro validado/corrigido.')
