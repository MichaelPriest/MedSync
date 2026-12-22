import test from 'node:test'
import assert from 'node:assert/strict'
import { digest, toBase64, fromBase64, encodeBundle, decodeBundle, eligible } from '../supabase/functions/_shared/tissArchiveBundle.ts'
const tenant='00000000-0000-4000-8000-000000000001'
const ids=(i)=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0')
async function fixture(kind='status_processado', count=10) {
 const items=[]
 for(let i=0;i<count;i++){
  const data=new TextEncoder().encode('<?xml version="1.0"?><mensagem>'+('status de consulta; '.repeat(80))+i+'</mensagem>')
  const hash_sha256=await digest(data),storage_path=tenant+'/tiss-auto/2026-10-01/'+hash_sha256+'.xml'
  const attachment={id:ids(200+i),tenant_id:tenant,categoria:'xml_tiss_webservice',storage_path,tamanho:data.length,descricao:'original'}
  const message={id:ids(100+i),tenant_id:tenant,storage_path,hash_sha256,recebido_em:'2026-10-01',tipo_mensagem:kind==='status_processado'?'STATUS_PROTOCOLO':'DEMONSTRATIVO_PAGAMENTO',status_processamento:kind==='status_processado'?'processado':'ignorado',metadata:{anexo_id:attachment.id,coleta_automatica:true,requer_acao_humana:false,classificacao_retorno:'sem_dados',extra:'preservar'} }
  items.push({message,attachment,xml_base64:toBase64(data),xml_bytes:data.length,content_type:'application/xml'})
 }
 return {format:'medsync-tiss-archive-v1',batch_id:ids(3),tenant_id:tenant,kind,items}
}
test('lossless compressed bundle and original row/hash matching',async()=>{
 const bundle=await fixture(),encoded=await encodeBundle(bundle),decoded=await decodeBundle(encoded.compressed,encoded.archiveSha256,encoded.payloadSha256)
 assert.deepEqual(decoded.bundle,bundle);assert.equal(decoded.messageIds.length,10);assert.ok(encoded.compressed.length<encoded.uncompressedBytes/3)
})
test('empty automated demonstrative copies also round trip',async()=>{
 const bundle=await fixture('demonstrativo_sem_dados',2),e=await encodeBundle(bundle);assert.deepEqual((await decodeBundle(e.compressed,e.archiveSha256,e.payloadSha256)).bundle,bundle)
})
test('rejects cross-tenant attachment and financial links',async()=>{
 const bundle=await fixture(),item=bundle.items[0]
 assert.equal(eligible(item.message,{...item.attachment,tenant_id:ids(99)},tenant,bundle.kind),false)
 for(const key of ['conciliacao_id','guia_tiss_id','glosa_id','recurso_id']) assert.equal(eligible(item.message,{...item.attachment,[key]:ids(55)},tenant,bundle.kind),false)
 assert.equal(eligible({...item.message,metadata:{...item.message.metadata,requer_acao_humana:true}},item.attachment,tenant,bundle.kind),false)
})
test('rejects corrupted original XML, duplicate items and mismatched kind',async()=>{
 const bundle=await fixture(),bad=structuredClone(bundle); bad.items[0].xml_base64=toBase64(new Uint8Array([1,2]))
 await assert.rejects(()=>encodeBundle(bad),/xml_integrity/)
 await assert.rejects(()=>encodeBundle({...bundle,items:[bundle.items[0],bundle.items[0]]}),/invalid_item/)
 await assert.rejects(()=>encodeBundle({...bundle,kind:'demonstrativo_sem_dados'}),/invalid_item/)
})
test('rejects altered compressed payload and wrong payload hash',async()=>{
 const e=await encodeBundle(await fixture()); const altered=e.compressed.slice(); altered[8]^=1
 await assert.rejects(()=>decodeBundle(altered,e.archiveSha256,e.payloadSha256),/archive_integrity/)
 await assert.rejects(()=>decodeBundle(e.compressed,e.archiveSha256,'0'.repeat(64)),/payload_integrity/)
})
test('base64 preserves binary bytes and BOM',()=>{const raw=Uint8Array.from([0xef,0xbb,0xbf,0,255,128,1]);assert.deepEqual(fromBase64(toBase64(raw)),raw)})
