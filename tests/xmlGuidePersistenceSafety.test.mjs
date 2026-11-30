import assert from 'node:assert/strict'
import fs from 'node:fs'

const source = fs.readFileSync(new URL('../src/pages/app/NovaConciliacao.jsx', import.meta.url), 'utf8')
const migration = fs.readFileSync(new URL('../supabase/migrations/20261130130000_atomic_xml_tiss_conciliation_import.sql', import.meta.url), 'utf8')

const extract = (startToken, endToken) => {
  const start = source.indexOf(startToken)
  const end = source.indexOf(endToken, start + startToken.length)
  assert.notEqual(start, -1, `Missing source section: ${startToken}`)
  assert.ok(end > start, `Invalid source section boundaries: ${startToken}`)
  return source.slice(start, end)
}

const guideBuilder = extract('const construirRowsGuiasXml', 'const importarGuiasAposSalvar')
assert.match(guideBuilder, /getElementsByTagName\('\*'\)/)
assert.match(guideBuilder, /localName === 'guiaResumoInternacao'/)
assert.match(guideBuilder, /localName === 'guiaSP-SADT'/)
assert.match(guideBuilder, /rows\.length/)

const singlePersistence = extract('const importarGuiasAposSalvar = async', 'const importarGuiasPdfSolusAposSalvar')
assert.match(singlePersistence, /GUIAS_BATCH_SIZE\s*=\s*50/)
assert.match(singlePersistence, /\.insert\(batch\)\s*\n\s*\.select\('id'\)/)
assert.match(singlePersistence, /if\s*\(error\)\s*\{\s*throw new Error/)
assert.match(singlePersistence, /gravadas !== batch\.length/)
assert.match(singlePersistence, /guiasImportadas !== rows\.length/)

const xmlModal = extract('const ModalImportarXML =', '// =============================================\n// COMPONENTE PRINCIPAL')
assert.match(xmlModal, /multiple/)
assert.match(xmlModal, /Promise\.all\(selectedFiles\.map/)
assert.match(xmlModal, /return \{ fileName: file\.name, fileSize: file\.size, error:/)
assert.match(xmlModal, /onPreviewBatch\(validFiles\)/)
assert.match(xmlModal, /item\.guias\.map/)

const batchPreview = extract('const handlePreviewXMLBatch', 'const handleInputChange')
assert.match(batchPreview, /setXmlBatchDrafts\(validPreviews\)/)
assert.match(batchPreview, /handlePreviewXML\(validPreviews\[0\]\)/)

const batchSubmit = extract('const handleSubmitXmlBatch', 'const handleSubmit = async')
assert.match(batchSubmit, /for \(const draft of xmlBatchDrafts\)/)
assert.match(batchSubmit, /catch \(importError\)/)
assert.match(batchSubmit, /find_conciliacao_duplicate/)
assert.match(batchSubmit, /medsync_import_xml_tiss_conciliacao/)
assert.match(batchSubmit, /guiasImportadas !== rows\.length/)
assert.match(batchSubmit, /Math\.abs\(somaGuias - valorXml\) > 0\.02/)
assert.match(batchSubmit, /draft\.protocolo/)
assert.match(batchSubmit, /draft\.notaFiscal/)
assert.match(batchSubmit, /draft\.dataPrevisaoPagamento/)
assert.match(batchSubmit, /draft\.competencia/)

const submit = extract('const handleSubmit = async', 'const meses =')
assert.match(submit, /if \(xmlBatchDrafts\.length\)/)
assert.match(submit, /await handleSubmitXmlBatch\(\)/)
assert.match(submit, /await importarGuiasAposSalvar\(conciliacaoId\)/)
assert.match(submit, /cleanupResults = await Promise\.all\(\[/)
assert.match(submit, /cleanupErrors\.length/)
assert.match(submit, /A reversão automática também apresentou falha/)

assert.match(migration, /create or replace function public\.medsync_import_xml_tiss_conciliacao/)
assert.match(migration, /security definer/)
assert.match(migration, /auth\.uid\(\)/)
assert.match(migration, /current_tenant_id/)
assert.match(migration, /convenios_unidades/)
assert.match(migration, /pg_advisory_xact_lock/)
assert.match(migration, /valor_pago_guia,[\s\S]*?valor_glosa_guia,[\s\S]*?'pendente'/)
assert.match(migration, /Persistência incompleta/)
assert.match(migration, /grant execute on function public\.medsync_import_xml_tiss_conciliacao/)
assert.match(migration, /new\.metadata->>'origem'.*importacao_massa_xml_tiss/s)

console.log('xmlGuidePersistenceSafety tests passed')
