import fs from 'node:fs'

const path = 'src/pages/app/ImportarDemonstrativo.jsx'
const source = fs.readFileSync(path, 'utf8')

const oldObservation = "        const observacaoLote = `[${new Date().toISOString()}] Demonstrativo ${numeroDemonstrativo} - Pagamento: R$ ${valorLiberadoProtocolo.toFixed(2)} | Glosa: R$ ${valorGlosaProtocolo.toFixed(2)} | Tributos: R$ ${tributosProtocolo.toFixed(2)} | Fator Rateio: ${(fatorRateioProtocolo * 100).toFixed(2)}% | Guias: ${guias.length}`;"
const newObservation = "        const observacaoLote = `[${new Date().toISOString()}] Demonstrativo ${numeroDemonstrativo} - Pagamento: R$ ${valorLiberadoProtocolo.toFixed(2)} | Glosa: R$ ${valorGlosaProtocolo.toFixed(2)} | Tributos XML: R$ ${tributosProtocolo.toFixed(2)} | Guias: ${guias.length}`;"

const oldFactor = "          fatorRateio: (fatorRateioProtocolo * 100).toFixed(2),"
const newFactor = "          criterioRateio: 'xml_debitos_creditos_proporcional_valor_liberado',"

if (!source.includes(oldObservation)) throw new Error('Âncora observacaoLote não encontrada')
if (!source.includes(oldFactor)) throw new Error('Âncora fatorRateio não encontrada')

const patched = source
  .replace(oldObservation, newObservation)
  .replace(oldFactor, newFactor)

if (patched.includes('fatorRateioProtocolo')) throw new Error('Ainda há referência a fatorRateioProtocolo')
fs.writeFileSync(path, patched)
console.log('ImportarDemonstrativo.jsx corrigido: referências órfãs de fatorRateioProtocolo removidas.')
