import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const service = fs.readFileSync(new URL('../src/services/anexosService.js', import.meta.url), 'utf8')

test('prepara uma unica aba antes de aguardar a signed URL', () => {
  const helperStart = service.indexOf('const prepararPopup')
  const fnStart = service.indexOf('export const abrirAnexoPrivado')
  const end = service.indexOf('export const uploadAnexoPrivado')
  const helper = service.slice(helperStart, fnStart)
  const fn = service.slice(fnStart, end)

  assert.match(helper, /window\.__medsyncOriginalWindowOpen \|\| window\.open\.bind\(window\)/)
  assert.match(helper, /const popup = abrir\('', '_blank'\)/)
  assert.match(fn, /const popup = newTab \? prepararPopup/)
  assert.match(fn, /await criarUrlAssinadaAnexo\(anexo\)/)
  assert.match(fn, /popup\.location\.replace\(url\)/)
  assert.match(fn, /popup\.close\(\)/)
  assert.doesNotMatch(fn, /window\.open\('', '_blank'/)
})

test('XML e detectado e renderizado formatado sem alterar o arquivo original', () => {
  assert.match(service, /export const ehAnexoXml/)
  assert.match(service, /nome\.endsWith\('\.xml'\)/)
  assert.match(service, /export const formatarXmlParaVisualizacao/)
  assert.match(service, /doc\.getElementById\('xml-content'\)\.textContent = formatado/)
  assert.match(service, /Ver XML original/)
  assert.match(service, /doc\.getElementById\('xml-original'\)\.href = urlOriginal/)
})
