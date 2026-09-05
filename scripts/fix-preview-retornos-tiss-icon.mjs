import fs from 'node:fs'

const path = 'src/pages/app/RetornosTiss.jsx'
let source = fs.readFileSync(path, 'utf8')
const matches = source.match(/TriangleAlert/g) || []

if (matches.length === 0) {
  console.log('RetornosTiss já usa ícone compatível.')
  process.exit(0)
}

if (matches.length !== 2) {
  throw new Error(`Esperadas 2 ocorrências de TriangleAlert; encontradas ${matches.length}.`)
}

source = source.replaceAll('TriangleAlert', 'AlertTriangle')
fs.writeFileSync(path, source)
console.log('Ícone de alerta TISS corrigido para AlertTriangle.')
