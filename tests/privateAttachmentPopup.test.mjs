import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const service = fs.readFileSync(new URL('../src/services/anexosService.js', import.meta.url), 'utf8')

test('abre a aba antes de aguardar a signed URL', () => {
  const start = service.indexOf('export const abrirAnexoPrivado')
  const end = service.indexOf('export const uploadAnexoPrivado')
  const fn = service.slice(start, end)

  const openIndex = fn.indexOf("window.open('', '_blank'")
  const awaitIndex = fn.indexOf('await criarUrlAssinadaAnexo(anexo)')

  assert.ok(openIndex >= 0, 'deve pré-abrir uma aba no gesto do usuário')
  assert.ok(awaitIndex >= 0, 'deve gerar uma signed URL')
  assert.ok(openIndex < awaitIndex, 'window.open precisa ocorrer antes do await para evitar bloqueio de popup')
  assert.match(fn, /popup\.location\.replace\(url\)/)
  assert.match(fn, /popup\.close\(\)/)
})
