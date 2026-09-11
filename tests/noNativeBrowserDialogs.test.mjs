import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

const extensions = new Set(['.js', '.jsx', '.ts', '.tsx'])
const nativeDialog = /(?<![\w$])(?:window\.)?(alert|confirm|prompt)\s*\(/g

const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const full = path.join(dir, entry.name)
  if (entry.isDirectory()) return walk(full)
  return extensions.has(path.extname(entry.name)) ? [full] : []
})

test('frontend não usa alert/confirm/prompt nativos; diálogos passam pelo SweetAlert', () => {
  const violations = []
  for (const file of walk('src')) {
    const source = fs.readFileSync(file, 'utf8')
    for (const match of source.matchAll(nativeDialog)) {
      const before = source.slice(0, match.index)
      const line = before.split('\n').length
      violations.push(`${file}:${line} -> ${match[0]}`)
    }
  }

  assert.deepEqual(violations, [], `Diálogos nativos encontrados:\n${violations.join('\n')}`)
})
