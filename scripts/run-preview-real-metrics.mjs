import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const sourcePath = 'scripts/apply-preview-real-metrics.mjs'
const tempPath = 'scripts/.apply-preview-real-metrics.fixed.mjs'
let source = fs.readFileSync(sourcePath, 'utf8')
const problematico = "const dataVencimento = new Date(`${String(vencimento).slice(0, 10)}T00:00:00`)"
const corrigido = "const dataVencimento = new Date(String(vencimento).slice(0, 10) + 'T00:00:00')"
if (!source.includes(problematico)) throw new Error('Trecho problemático do codemod não encontrado.')
source = source.replace(problematico, corrigido)
fs.writeFileSync(tempPath, source)
try {
  await import(pathToFileURL(path.resolve(tempPath)).href)
} finally {
  fs.rmSync(tempPath, { force: true })
}
