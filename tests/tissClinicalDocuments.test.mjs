import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { detectTissDocumentFormat, clinicalAttachmentMatchesGuide, privateClinicalAttachmentPath, encodeTissDocumentBase64 } from '../supabase/functions/_shared/tissClinicalDocuments.mjs'

const guide = { id:'g', tenant_id:'t', paciente_id:'p', atendimento_id:'a' }
const attachment = { id:'doc', tenant_id:'t', paciente_id:'p', atendimento_id:'a', storage_path:'t/clinica/p/a/doc.png' }
test('documentos são limitados ao paciente, tenant e episódio ou origem consolidada', () => {
  assert.equal(clinicalAttachmentMatchesGuide(attachment,guide),true)
  assert.equal(clinicalAttachmentMatchesGuide({...attachment,atendimento_id:'other'},guide),false)
  assert.equal(clinicalAttachmentMatchesGuide({...attachment,atendimento_id:'other'},guide,['other']),true)
  assert.equal(clinicalAttachmentMatchesGuide({...attachment,tenant_id:'other'},guide,['a']),false)
  assert.equal(clinicalAttachmentMatchesGuide({...attachment,paciente_id:'other'},guide,['a']),false)
  assert.equal(clinicalAttachmentMatchesGuide({...attachment,atendimento_id:null},guide),true)
})
test('anexo privado e formato binário verificados', () => {
  assert.equal(privateClinicalAttachmentPath(attachment),attachment.storage_path)
  assert.equal(privateClinicalAttachmentPath({...attachment,storage_path:'t/clinica/other/a/doc.png'}),null)
  assert.equal(privateClinicalAttachmentPath({...attachment,storage_path:'t/clinica/p/../other/doc.png'}),null)
  assert.equal(detectTissDocumentFormat(Uint8Array.from([0x89,0x50,0x4e,0x47,13,10,26,10])),'03')
  assert.equal(detectTissDocumentFormat(new TextEncoder().encode('%PDF-1.7')),'02')
  assert.equal(detectTissDocumentFormat(new TextEncoder().encode('<html>')) ,null)
  assert.equal(encodeTissDocumentBase64(Uint8Array.from([1,2,3])),'AQID')
  assert.throws(()=>encodeTissDocumentBase64(new Uint8Array()))
})
test('preparação de XML retorna antes de configuração de envio, gravação ou transporte', () => {
  const source=readFileSync(new URL('../supabase/functions/integracao-tiss/index.ts',import.meta.url),'utf8')
  const block=source.split("if (['preparar_documento_clinica'")[1].split("if (action === 'obter_configuracao')")[0]
  assert.match(block,/requireRole\(profile, ADMIN_ROLES\)/)
  assert.match(block,/clinicalAttachmentMatchesGuide/)
  assert.match(block,/const send = action === 'enviar_documento_clinica' \|\| action === 'enviar_cancelamento_clinica'/)
  const execute=block.split('const execute = async')[1]
  const before=execute.split('if (!send) return jsonResponse')[0]
  assert.match(before,/transmitido:false/)
  assert.doesNotMatch(before,/fetchTiss|endpointFor|persistIncomingXml|\.insert\(|\.update\(|\.delete\(|\.rpc\(/)
  assert.ok(execute.indexOf('if (!send) return jsonResponse') < execute.indexOf("rpc('clinica_iniciar_operacao_tiss'"))
  assert.ok(execute.indexOf('if (!send) return jsonResponse') < execute.indexOf('await fetchTiss('))
  const preparation=block.split('const execute = async')[1].split("if (action === 'preparar_cancelamento_clinica' || action === 'enviar_cancelamento_clinica')")[1]
  assert.doesNotMatch(preparation,/fetchTiss|persistIncomingXml|\.insert\(|\.update\(|\.delete\(/)
})
