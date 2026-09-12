import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../src/pages/app/UploadProtocolo.jsx', import.meta.url), 'utf8')

test('upload de protocolo não gera identificador sintético', () => {
  assert.doesNotMatch(source, /gerarProtocoloAutomatico/)
  assert.doesNotMatch(source, /PROT-\$\{/)
  assert.doesNotMatch(source, /Math\.random\s*\(/)
  assert.match(source, /Informe o número real do protocolo fornecido pela operadora/)
})

test('OCR usa extrator seguro e exige confirmação quando necessário', () => {
  assert.match(source, /extractOcrDocumentData/)
  assert.match(source, /requerConfirmacao/)
  assert.match(source, /confirmadoPeloUsuario/)
  assert.match(source, /Confirme manualmente o protocolo correto/)
})

test('PDF é renderizado página por página antes do OCR', () => {
  assert.match(source, /pdfjs-dist/)
  assert.match(source, /for \(let numero = 1; numero <= pdf\.numPages; numero \+= 1\)/)
  assert.match(source, /pagina\.render/)
  assert.match(source, /reconhecerImagem\(canvas, numero, pdf\.numPages\)/)
})

test('comprovante usa storage privado padronizado', () => {
  assert.match(source, /uploadAnexoPrivado/)
  assert.doesNotMatch(source, /getPublicUrl\(/)
})
