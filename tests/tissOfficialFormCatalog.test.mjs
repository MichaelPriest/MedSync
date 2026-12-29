import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { jsPDF } from 'jspdf'
import { PDFDocument, PDFName } from 'pdf-lib'
import { composeOfficialPdf } from '../src/services/tiss/officialVectorPdf.js'
import { OFFICIAL_FORMS, officialForm, renderOfficialForm, fitOfficialText, xmlLeaves } from '../src/services/tiss/officialFormCatalog.js'

const pdf = form => new jsPDF({ orientation: form.portrait ? 'portrait' : 'landscape', unit: 'pt', format: [form.width, form.height] })
const loadVector = async id => new Uint8Array(await readFile(new URL('../public/tiss/oficial-202511/' + id + '.pdf', import.meta.url)))
const load = async f => new Uint8Array(await readFile(new URL('../public/tiss/oficial-202511/' + f.asset, import.meta.url)))
test('18 official forms, 4 portrait and 4 automatic', async () => {
  assert.equal(OFFICIAL_FORMS.length, 18)
  assert.equal(new Set(OFFICIAL_FORMS.map(f => f.page)).size, 18)
  assert.equal(OFFICIAL_FORMS.filter(f => f.portrait).length, 4)
  assert.equal(OFFICIAL_FORMS.filter(f => f.automatic).length, 4)
  assert.equal(OFFICIAL_FORMS.filter(f => f.vector).length, 18)
  assert.ok(OFFICIAL_FORMS.filter(f => f.automatic).every(f => f.vector))
  assert.equal(OFFICIAL_FORMS.filter(f => f.traced).length, 4)
  for (const form of OFFICIAL_FORMS) {
    const bytes = await load(form)
    const view = new DataView(bytes.buffer, bytes.byteOffset)
    assert.equal(view.getUint32(0), 0x89504e47)
    const ratio = view.getUint32(16) / view.getUint32(20)
    assert.ok(Math.abs(ratio - form.width / form.height) < .002, form.id)
    const doc = pdf(form)
    await renderOfficialForm(doc, form, [[], [{ x: 10, y: 20, width: 200, size: 7, text: 'EXEMPLO' }]])
    assert.equal(doc.getNumberOfPages(), 2)
    assert.ok(Math.abs(doc.internal.pageSize.getWidth() - form.width) < .01)
    assert.match(doc.output(), /EXEMPLO/)
    doc.autoPrint()
    const final = await PDFDocument.load(await composeOfficialPdf(doc, loadVector))
    assert.equal(final.getPageCount(), 2)
    assert.ok(final.catalog.get(PDFName.of('OpenAction')))
    const resources = final.getPages()[0].node.Resources().lookup(PDFName.of('XObject'))
    assert.ok(resources)
    const xobjects = resources.entries().map(([,ref]) => final.context.lookup(ref))
    assert.ok(xobjects.some(obj => obj.dict.get(PDFName.of('Subtype')).toString() === '/Form'))
    // Inspeciona também objetos indiretos aninhados: nenhum raster em
    // qualquer uma das folhas ou matrizes, não apenas no primeiro nível.
    const images = final.context.enumerateIndirectObjects().filter(([, obj]) =>
      obj.dict?.get(PDFName.of('Subtype'))?.toString() === '/Image')
    assert.equal(images.length, 0, form.id)

  }
})
test('overflow blocks by default; explicit truncation does not change source', () => {
  const form = officialForm('consulta')
  const doc = pdf(form)
  const field = { x: 10, y: 20, width: 10, size: 7, text: '12345678901234567890' }
  assert.throws(() => fitOfficialText(doc, form, field), /não cabe/)
  assert.ok(fitOfficialText(doc, form, { ...field, truncate: true }).text.length < field.text.length)
  assert.equal(field.text, '12345678901234567890')
  assert.throws(() => fitOfficialText(doc, form, { ...field, x: -1 }), /inválido/)
})
test('XML external declarations and excessive size are rejected', () => {
  assert.throws(() => xmlLeaves('<!DOCTYPE x [<!ENTITY i SYSTEM "file:///etc/passwd">]><x/>'), /não permitida/)
  assert.throws(() => xmlLeaves('x'.repeat(5_000_001)), /grande/)
})
test('XML leaves keep exact namespace and repeated paths', () => {
  const node = (nodeName, textContent, children = []) => ({ nodeName, textContent, children })
  const root = node('ans:root', '', [node('ans:guia', '', [node('ans:numero', '001')]), node('ans:guia', '', [node('ans:numero', '002')])])
  class Parser { parseFromString() { return { documentElement: root, getElementsByTagName: () => [] } } }
  assert.deepEqual(xmlLeaves('<x/>', Parser), [
    {path:'/ans:root[1]/ans:guia[1]/ans:numero[1]', value:'001'},
    {path:'/ans:root[1]/ans:guia[2]/ans:numero[1]', value:'002'},
  ])
})
