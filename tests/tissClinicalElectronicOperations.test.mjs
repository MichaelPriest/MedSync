import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const src=readFileSync(new URL('../supabase/functions/integracao-tiss/index.ts',import.meta.url),'utf8')
const action=src.split("if (['preparar_documento_clinica'")[1].split("if (action === 'obter_configuracao')")[0]
test('envio eletrônico exige liberação, confirmação, registro e validação antes da caixa TISS',()=>{
  assert.match(action,/requireRole\(profile, ADMIN_ROLES\)/)
  assert.match(action,/body\?\.confirmar_envio !== true/)
  assert.match(action,/item\.habilitado===true/)
  assert.match(action,/p_endpoint_hash:await sha256Hex\(endpoint\)/)
  assert.ok(action.indexOf("rpc('clinica_iniciar_operacao_tiss'")<action.indexOf('await fetchTiss('))
  assert.ok(action.indexOf('parseClinicalDocumentReceipt(text')<action.indexOf('await persistIncomingXml('))
  assert.match(action,/preventRedirect:true/)
  assert.match(action,/alteracao_financeira:false,alteracao_cadastro:false/)
})
test('documento possui chave estável por conteúdo, guia, tipo e natureza',()=>{
  assert.match(action,/documentHash = await sha256Hex\(encodeTissDocumentBase64\(bytes\)\)/)
  assert.match(action,/'documento:'\+guide\.id\+':'\+documentHash\+':'\+type\+':'\+nature/)
})
