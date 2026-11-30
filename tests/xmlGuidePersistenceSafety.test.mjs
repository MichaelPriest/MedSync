import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../src/pages/app/NovaConciliacao.jsx', import.meta.url), 'utf8')
const start = source.indexOf('const importarGuiasAposSalvar = async')
const end = source.indexOf('const importarGuiasPdfSolusAposSalvar', start)
assert.notEqual(start, -1, 'XML guide persistence handler must exist')
assert.ok(end > start, 'XML guide persistence handler must have a bounded implementation')

const handler = source.slice(start, end)
assert.match(handler, /GUIAS_BATCH_SIZE\s*=\s*50/)
assert.match(handler, /getElementsByTagName\('ans:guiaResumoInternacao'\)/)
assert.match(handler, /getElementsByTagName\('guiaResumoInternacao'\)/)
assert.match(handler, /getElementsByTagName\('ans:guiaSP-SADT'\)/)
assert.match(handler, /getElementsByTagName\('guiaSP-SADT'\)/)
assert.match(handler, /\.insert\(batch\)\s*\n\s*\.select\('id'\)/)
assert.match(handler, /if\s*\(error\)\s*\{\s*throw new Error/)
assert.match(handler, /gravadas !== batch\.length/)
assert.match(handler, /guiasImportadas !== rows\.length/)
assert.doesNotMatch(handler, /if\s*\(!error\)\s*guiasImportadas\+\+/)

const submitStart = source.indexOf('const handleSubmit = async')
const submitEnd = source.indexOf('const meses =', submitStart)
const submit = source.slice(submitStart, submitEnd)
assert.match(submit, /await importarGuiasAposSalvar\(conciliacaoId\)/)
assert.match(submit, /from\('guias_tiss'\)\s*\n\s*\.delete\(\)/)
assert.match(submit, /from\('conciliacoes'\)\s*\n\s*\.delete\(\)/)
assert.match(submit, /cleanupResults = await Promise\.all\(\[/)
assert.match(submit, /cleanupErrors\.length/)
assert.match(submit, /A reversão automática também apresentou falha/)

console.log('xmlGuidePersistenceSafety tests passed')
