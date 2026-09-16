import fs from 'node:fs'
const path = 'src/pages/app/Relatorios.jsx'
let source = fs.readFileSync(path, 'utf8')
const trecho = '      const datasPagamentoReal = obterDatasPagamento(c)\n'
if (!source.includes(trecho)) throw new Error('Variável legada não encontrada')
source = source.replace(trecho, '')
if (source.includes('datasPagamentoReal')) throw new Error('Ainda há referência a datasPagamentoReal')
fs.writeFileSync(path, source)
