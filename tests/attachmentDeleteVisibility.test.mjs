import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const guard = fs.readFileSync(new URL('../src/lib/attachmentDeleteVisibility.js', import.meta.url), 'utf8')
const main = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8')

test('somente admin_grupo pode visualizar exclusao de anexos', () => {
  assert.match(guard, /const ADMIN_ROLE = 'admin_grupo'/)
  assert.match(guard, /button\.hidden = !podeExcluir/)
  assert.match(guard, /lucide-trash-2/)
  assert.match(guard, /lucide-eye/)
})

test('guarda visual de anexos e carregado na aplicacao', () => {
  assert.match(main, /attachmentDeleteVisibility/)
})
