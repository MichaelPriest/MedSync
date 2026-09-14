import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync(new URL('../src/pages/app/UploadXML.jsx', import.meta.url), 'utf8')
assert.match(page, /Visualização do XML TISS/)
assert.match(page, /XML formatado/)
assert.match(page, /Guias identificadas/)
assert.match(page, /const formatXml =/)
assert.match(page, /setXmlRaw\(normalizeXmlText\(text\)\)/)
assert.match(page, /previewMode === 'xml'/)
assert.match(page, /previewMode === 'guias'/)
assert.match(page, /Somente leitura/)
console.log('xmlViewerConciliacao tests passed')
