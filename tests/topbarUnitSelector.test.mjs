import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../src/components/layout/AppHeader.jsx', import.meta.url), 'utf8')

test('seletor de unidade aparece sempre que houver unidades, inclusive para platform admin', () => {
  assert.match(source, /\{unidades\.length > 0 && \(/)
  assert.doesNotMatch(source, /!isSystemAdmin && unidades\.length > 0/)
})
