import test from 'node:test'
import assert from 'node:assert/strict'
import { toBase64,digest } from '../supabase/functions/_shared/tissArchiveBundle.ts'
import { emptyPaymentAllowed,moveEmptyPayment,validEmptyBatchIds,emptyPaymentRowsAllowed,moveEmptyPaymentBatch } from '../supabase/functions/_shared/tissArchiveMove.ts'
const tenant='00000000-0000-4000-8000-000000000001'
const id='00000000-0000-4000-8000-000000000002'
async function item(xml='<mensagemTISS><demonstrativoPagamento/></mensagemTISS>'){
 const bytes=new TextEncoder().encode(xml),hash_sha256=await digest(bytes)
 return {message:{id,tenant_id:tenant,hash_sha256,storage_path:tenant+'/tiss-auto/2026-01-01/'+hash_sha256+'.xml',tipo_mensagem:'DEMONSTRATIVO_PAGAMENTO',status_processamento:'ignorado',origem:'webservice',metadata:{classificacao_retorno:'sem_dados',coleta_automatica:true,requer_acao_humana:false,auto_conciliacao:{criadas:0,existentes:0,conciliacoes:[],revisao:[{lote:null,protocolo:null,motivo:'sem dados'}]}}},attachment:{},xml_bytes:bytes.length,xml_base64:toBase64(bytes)}
}
function client(fixture,{beginState='claimed',removeError=false,finishState='archived',modify=false}={}){
 const calls=[]
 const admin={storage:{from(bucket){assert.equal(bucket,'anexos');return {
  async download(path){assert.equal(path,fixture.message.storage_path);calls.push('download');let b=Uint8Array.from(atob(fixture.xml_base64),v=>v.charCodeAt(0));if(modify)b[0]^=1;return {data:new Blob([b]),error:null}},
  async remove(paths){assert.deepEqual(paths,[fixture.message.storage_path]);calls.push('remove');return {error:removeError?Error('failure'):null}}
 }}},async rpc(name,args){calls.push(name);if(name.endsWith('begin_empty_move'))return {data:{state:args.p_dry_run?'ready':beginState},error:null};assert.equal(args.p_path,fixture.message.storage_path);return {data:{state:finishState},error:null}}}
 return {admin,calls}
}
test('only empty payment response with no business payload is eligible',async()=>{
 const f=await item();assert.equal(emptyPaymentAllowed(f),true)
 for(const x of ['<valorPago>0</valorPago>','<ans:numeroProtocolo>1</ans:numeroProtocolo>','<dadosBeneficiario/>','<!DOCTYPE anything>'])assert.equal(emptyPaymentAllowed(await item('<demonstrativoPagamento>'+x+'</demonstrativoPagamento>')),false)
 const s=structuredClone(f);s.message.tipo_mensagem='STATUS_PROTOCOLO';assert.equal(emptyPaymentAllowed(s),false)
 const a=structuredClone(f);a.message.metadata.auto_conciliacao.criadas=1;assert.equal(emptyPaymentAllowed(a),false)
})
test('dry run reads source and checks claim but never removes the file',async()=>{
 const f=await item(),c=client(f);assert.equal(await moveEmptyPayment(c.admin,id,f,'copiado',true),'ready')
 assert.deepEqual(c.calls,['download','medsync_tiss_archive_begin_empty_move'])
})
test('move verifies source before claim, then removes exact path and finalizes',async()=>{
 const f=await item(),c=client(f);assert.equal(await moveEmptyPayment(c.admin,id,f,'copiado',false),'archived')
 assert.deepEqual(c.calls,['download','medsync_tiss_archive_begin_empty_move','remove','medsync_tiss_archive_finish_empty_move'])
})
test('hash mismatch or busy claim must not delete anything',async()=>{
 const f=await item(),c=client(f,{modify:true});assert.equal(await moveEmptyPayment(c.admin,id,f,'copiado',false),'source_changed');assert.deepEqual(c.calls,['download'])
 const b=client(f,{beginState:'busy'});assert.equal(await moveEmptyPayment(b.admin,id,f,'movendo',false),'busy');assert.deepEqual(b.calls,['medsync_tiss_archive_begin_empty_move'])
})
test('failed remove leaves resumable moving state, never finalizes',async()=>{
 const f=await item(),c=client(f,{removeError:true});assert.equal(await moveEmptyPayment(c.admin,id,f,'copiado',false),'cleanup_pending')
 assert.deepEqual(c.calls,['download','medsync_tiss_archive_begin_empty_move','remove'])
})
test('already archived or restored stays untouched',async()=>{
 const f=await item(),c=client(f);assert.equal(await moveEmptyPayment(c.admin,id,f,'arquivado',false),'already_archived');assert.equal(await moveEmptyPayment(c.admin,id,f,'restaurado',false),'restored_retained');assert.equal(c.calls.length,0)
})

test('explicit batches reject duplicates, empty sets and oversized selections',()=>{
 assert.equal(validEmptyBatchIds([id]),true)
 for(const ids of [[],[id,id],[id,id.toUpperCase()],['invalid'],Array(41).fill(id)])assert.equal(validEmptyBatchIds(ids),false)
})
test('explicit empty-payment copy requires old, same-tenant rows and original private path',async()=>{
 const f=await item(),m={...f.message,recebido_em:'2026-01-01T00:00:00Z'}
 const a={id:tenant,tenant_id:tenant,categoria:'xml_tiss_webservice',storage_path:m.storage_path,tamanho:f.xml_bytes,url:'medsync-private://anexos/'+m.storage_path}
 m.metadata.anexo_id=a.id
 const cutoff='2026-11-01T00:00:00Z'
 assert.equal(emptyPaymentRowsAllowed(m,a,cutoff),true)
 assert.equal(emptyPaymentRowsAllowed({...m,recebido_em:'2026-12-01T00:00:00Z'},a,cutoff),false)
 assert.equal(emptyPaymentRowsAllowed({...m,metadata:{...m.metadata,clinica_lote_id:null}},a,cutoff),false)
 assert.equal(emptyPaymentRowsAllowed(m,{...a,tenant_id:id},cutoff),false)
 assert.equal(emptyPaymentRowsAllowed(m,{...a,url:'https://other.example'},cutoff),false)
})

async function batchFixture(){
 const one=await item('<mensagemTISS><demonstrativoPagamento/></mensagemTISS>')
 const two=await item('<mensagemTISS><demonstrativoPagamento>sem retorno</demonstrativoPagamento></mensagemTISS>')
 two.message.id=tenant
 return [one,two]
}
function batchClient(items,{state='claimed',corrupt=false,removeError=false,finishFailure=false}={}){
 const calls=[]
 const admin={storage:{from(bucket){assert.equal(bucket,'anexos');return {
  async download(path){calls.push('download');const f=items.find(i=>i.message.storage_path===path);let b=Uint8Array.from(atob(f.xml_base64),v=>v.charCodeAt(0));if(corrupt&&f===items[1])b[0]^=1;return {data:new Blob([b]),error:null}},
  async remove(paths){calls.push('remove');assert.deepEqual(paths,items.map(i=>i.message.storage_path));return {error:removeError?Error('failure'):null}}
 }}},async rpc(name,args){calls.push(name);if(name.endsWith('begin_empty_batch')){assert.equal(args.p_items.length,items.length);return {data:{state:args.p_dry_run?'ready':state,item_count:items.length},error:null}}return {data:{state:finishFailure&&args.p_message_id===items[1].message.id?'source_conflict':'archived'},error:null}}}
 return {admin,calls}
}
test('batch dry run validates all sources and never removes',async()=>{
 const f=await batchFixture(),c=batchClient(f);assert.deepEqual((await moveEmptyPaymentBatch(c.admin,id,f,true)).state,'ready');assert.equal(c.calls.includes('remove'),false)
})
test('batch source corruption and linked rows prevent every removal',async()=>{
 const f=await batchFixture(),c=batchClient(f,{corrupt:true});assert.equal((await moveEmptyPaymentBatch(c.admin,id,f,false)).state,'source_changed');assert.deepEqual(c.calls,['download','download'])
 const b=batchClient(f,{state:'linked_metadata'});assert.equal((await moveEmptyPaymentBatch(b.admin,id,f,false)).state,'linked_metadata');assert.equal(b.calls.includes('remove'),false)
})
test('batch removal occurs once only after transactional claim and all items finalize',async()=>{
 const f=await batchFixture(),c=batchClient(f);const r=await moveEmptyPaymentBatch(c.admin,id,f,false)
 assert.deepEqual(r,{state:'archived',item_count:2,archived:2,pending:0})
 assert.deepEqual(c.calls,['download','download','medsync_tiss_archive_begin_empty_batch','remove','medsync_tiss_archive_finish_empty_move','medsync_tiss_archive_finish_empty_move'])
})
test('batch cleanup failures preserve resumable claims',async()=>{
 const f=await batchFixture(),c=batchClient(f,{removeError:true});assert.deepEqual(await moveEmptyPaymentBatch(c.admin,id,f,false),{state:'cleanup_pending',item_count:2,archived:0,pending:2})
 const b=batchClient(f,{finishFailure:true});assert.deepEqual(await moveEmptyPaymentBatch(b.admin,id,f,false),{state:'cleanup_pending',item_count:2,archived:1,pending:1})
})
