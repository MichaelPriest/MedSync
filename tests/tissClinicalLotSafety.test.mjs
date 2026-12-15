import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const source=readFileSync(new URL('../supabase/functions/integracao-tiss/index.ts',import.meta.url),'utf8')
const block=source.split("if (action === 'enviar_lote_clinica')")[1].split("if (action === 'recuperar_transmissao_clinica')")[0]
test('envio exige guias em_lote e reclama tentativa antes de transportar',()=>{
  assert.match(block,/guide.status !== 'em_lote'/)
  assert.ok(block.indexOf('assertClinicalLotRequest(xml')<block.indexOf('const response = await fetchTiss'))
  assert.ok(block.indexOf("admin.rpc('clinica_iniciar_transmissao_tiss'")<block.indexOf('const response = await fetchTiss'))
  assert.ok(block.indexOf('const receipt = parseClinicalLotReceipt')<block.indexOf("admin.rpc('clinica_confirmar_transmissao_tiss'"))
  assert.match(block,/p_updated_at: lote.updated_at/)
  assert.match(block,/O XML informado difere/)
  assert.match(block,/queuedReceipt\.id/)
})
test('recuperação administrativa valida XML e confirma sem transmissão',()=>{
  const recovery=source.split("if (action === 'recuperar_transmissao_clinica')")[1].split("if (action === 'importar_retorno_portal_clinica')")[0]
  assert.match(recovery,/requireRole\(profile, ADMIN_ROLES\)/)
  assert.match(recovery,/parseClinicalLotReceipt/)
  assert.match(recovery,/clinica_confirmar_transmissao_tiss/)
  assert.doesNotMatch(recovery,/fetchTiss\(/)
})
test('status clínico confere vínculo e não altera finanças',()=>{
  const status=source.split("if (action === 'consultar_status_protocolo')")[1].split("if (action === 'consultar_status_autorizacao')")[0]
  assert.match(status,/parseClinicalProtocol/)
  assert.match(status,/alteracao_financeira: false/)
  assert.match(status,/Conciliação informada não pertence/)
})

test('envio e consulta de protocolo preservam o ambiente e a identidade técnica histórica',()=>{
 assert.ok(block.includes('identidade_prestador_sha256:identityHash'))
 assert.ok(block.includes('ambiente:environment'))
 assert.ok(block.includes('fetchTiss(endpoint, config, xml, {preventRedirect:true})'))
 const status=source.split("if (action === 'consultar_status_protocolo')")[1].split("if (action === 'consultar_status_autorizacao')")[0]
 assert.ok(status.includes("receiptMessage.numero_protocolo!==protocol"))
 assert.ok(status.includes("receiptMessage.versao_tiss!==version"))
 assert.ok(status.includes("receiptMessage.metadata?.clinica_lote_id!==clinicaLote.id"))
 assert.ok(status.indexOf('Ambiente atual difere')<status.indexOf('await fetchTiss'))
 assert.ok(status.indexOf('Identidade do prestador difere')<status.indexOf('await fetchTiss'))
 assert.ok(status.indexOf('assertTissPayloadBeforeTransport(scopedConfig,requestXml)')<status.indexOf('await fetchTiss'))
})
