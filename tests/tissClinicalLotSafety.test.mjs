import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const source = readFileSync(new URL('../supabase/functions/integracao-tiss/index.ts',import.meta.url),'utf8')
const block = source.split("if (action === 'enviar_lote_clinica')")[1].split("if (action === 'importar_retorno_portal_clinica')")[0]
test('lote registra tentativa antes de transportar, e somente vincula protocolo depois do recibo',()=>{
  assert.ok(block.indexOf('assertClinicalLotRequest(xml') < block.indexOf('const response = await fetchTiss'))
  assert.ok(block.indexOf('resultado_incerto') < block.indexOf('const response = await fetchTiss'))
  assert.ok(block.indexOf('const receipt = parseClinicalLotReceipt') < block.indexOf('const loteStatus'))
  assert.match(block,/\.eq\('updated_at', lote.updated_at\)/)
  assert.match(block,/O XML informado difere/)
  assert.match(block,/queuedReceipt\.id/)
})
test('status clínico confere vínculo e nunca afirma efeito financeiro',()=>{
  const block=source.split("if (action === 'consultar_status_protocolo')")[1].split("if (action === 'consultar_status_autorizacao')")[0]
  assert.match(block,/parseClinicalProtocol/)
  assert.match(block,/alteracao_financeira: false/)
  assert.match(block,/Conciliação informada não pertence/)
})
