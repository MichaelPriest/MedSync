import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {priorAuthEndpoint,validatePriorAuthItems,validatePriorAuthResponse} from '../supabase/functions/_shared/tissClinicalPriorAuthorization.mjs'
const items=[{tabela:'22',codigo:'12345678',descricao:'Procedimento fictício',solicitada:'10',concedida:'0'}]
test('endpoint SP/SADT é explícito e permanece no domínio HTTPS da integração',()=>{
 assert.equal(priorAuthEndpoint('https://example.invalid/base','/tiss/authorize'),'https://example.invalid/tiss/authorize')
 for(const path of ['//other.invalid/authorize','https://other.invalid/a','/','/a?token=x','/a#fragment'])assert.throws(()=>priorAuthEndpoint('https://example.invalid',path))
 assert.throws(()=>priorAuthEndpoint('http://example.invalid','/tiss'))
})
test('itens não aceitam saldo concedido, duplicidade ou quantidade fracionária',()=>{
 assert.equal(validatePriorAuthItems(items)[0].quantidade,10)
 for(const invalid of [[...items,...items],[{...items[0],concedida:'1'}],[{...items[0],solicitada:'1.5'}],[{...items[0],solicitada:'1000'}]])assert.throws(()=>validatePriorAuthItems(invalid))
})
test('retorno parcial preserva a quantidade real sem criar saldo',()=>{
 const item={codigo_tabela:'22',codigo_procedimento:'12345678',quantidade_solicitada:10,quantidade_autorizada:4}
 const receipt={status:'parcial',numero_guia_operadora:'OPERADORA1',itens_autorizados:[item]}
 const result=validatePriorAuthResponse(receipt,items)
 assert.equal(result.itens_autorizados[0].quantidade_autorizada,4)
 assert.equal(result.alteracao_saldo,false)
 assert.equal(result.alteracao_financeira,false)
 assert.throws(()=>validatePriorAuthResponse({...receipt,status:'autorizada'},items))
 assert.throws(()=>validatePriorAuthResponse({...receipt,itens_autorizados:[{...item,quantidade_autorizada:11}]},items))
 assert.throws(()=>validatePriorAuthResponse({...receipt,itens_autorizados:[{...item,codigo_procedimento:'OUTRO'}]},items))
 assert.throws(()=>validatePriorAuthResponse({...receipt,itens_autorizados:[item,item]},items))
 assert.equal(validatePriorAuthResponse({...receipt,status:'autorizada',itens_autorizados:[{...item,quantidade_autorizada:10}]},items).status,'autorizada')
 assert.equal(validatePriorAuthResponse({status:'solicitada',itens_autorizados:[]},items).alteracao_saldo,false)
})
test('solicitação real usa rascunho versionado e registra tentativa antes de transmitir',()=>{
 const s=readFileSync(new URL('../supabase/functions/integracao-tiss/index.ts',import.meta.url),'utf8')
 const b=s.split("if (['listar_solicitacao_previa_tiss'")[1].split('    // Recovery uses the immutable operation references')[0]
 assert.match(b,/requireRole\(profile,ADMIN_ROLES\)/)
 assert.match(b,/prior\.status!=='rascunho'/)
 assert.match(b,/validatePriorAuthItems\(prior\.itens\)/)
 assert.ok(b.indexOf('clinica_iniciar_solicitacao_previa_tiss')<b.indexOf('await fetchTiss(endpoint,scoped,xml'))
 assert.match(b,/preventRedirect:true/)
 assert.match(b,/alteracao_saldo:false/)
 assert.doesNotMatch(b,/\.from\('clinica_atendimentos'\)|\.from\('clinica_autorizacoes_tiss'\)/)
})

test('retornos posteriores permitem pendência sem reabrir decisão conclusiva ou retransmitir',()=>{
 const source=readFileSync(new URL('../supabase/functions/integracao-tiss/index.ts',import.meta.url),'utf8')
 const block=source.split("if (['listar_solicitacao_previa_tiss'")[1].split('    // Recovery uses the immutable operation references')[0]
 const finalizer=block.split('const finalize=')[1].split("if(action==='recuperar_solicitacao_previa_tiss')")[0]
 const recovery=block.split("if(action==='recuperar_solicitacao_previa_tiss')")[1].split("if(action==='listar_solicitacao_previa_tiss')")[0]
 assert.ok(finalizer.includes("['resultado_incerto','solicitada'].includes(previousState)"))
 assert.ok(finalizer.includes(".eq('estado',previousState)"))
 assert.ok(finalizer.includes("claim.eq('mensagem_id',op.mensagem_id)"))
 assert.ok(finalizer.includes("claim.is('mensagem_id',null)"))
 assert.ok(finalizer.includes("op.mensagem_id===queued.id"))
 assert.ok(finalizer.includes("op.retorno.numero_guia_operadora!==receipt.numero_guia_operadora"))
 assert.ok(recovery.includes("['resultado_incerto','solicitada'].includes(op.estado)"))
 assert.ok(recovery.includes('confirmar_retorno_posterior!==true'))
 assert.doesNotMatch(recovery,/fetchTiss\(/)
 const ui=readFileSync(new URL('../src/components/clinica/ClinicPriorAuthElectronic.jsx',import.meta.url),'utf8')
 assert.ok(ui.includes("confirmar_retorno_posterior:op.estado==='solicitada'"))
 assert.ok(ui.includes('Importar retorno posterior da operadora'))
})
