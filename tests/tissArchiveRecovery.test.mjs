import { readTissXml, XML_TABLE } from '../supabase/functions/_shared/tissPackedXml.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { digest,toBase64,encodeBundle } from '../supabase/functions/_shared/tissArchiveBundle.ts'
import { loadVerifiedArchive,restoreArchivedTissByHash,verifyRecoverableItem } from '../supabase/functions/_shared/tissArchiveRecovery.ts'
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
async function fixture({state='arquivado',rowState='ready',present=false,corrupt=false,lookupError=false,uploadRace=false}={}){
 const raw=new TextEncoder().encode('<?xml version="1.0"?><statusProtocolo>1</statusProtocolo>')
 const tenant=id(1),hash=await digest(raw),path=tenant+'/tiss-auto/2026-10-01/'+hash+'.xml',batch=id(2)
 const attachment={id:id(4),tenant_id:tenant,categoria:'xml_tiss_webservice',storage_path:path,tamanho:raw.length}
 const message={id:id(3),tenant_id:tenant,storage_path:path,hash_sha256:hash,tipo_mensagem:'STATUS_PROTOCOLO',status_processamento:'processado',metadata:{anexo_id:attachment.id,coleta_automatica:true,requer_acao_humana:false}}
 const item={message,attachment,xml_base64:toBase64(raw),xml_bytes:raw.length,content_type:'application/xml'}
 const bundle={format:'medsync-tiss-archive-v1',batch_id:batch,tenant_id:tenant,kind:'status_processado',items:[item]},enc=await encodeBundle(bundle)
 const index={message_id:message.id,tenant_id:tenant,batch_id:batch,attachment_id:attachment.id,hash_sha256:hash,arquivo_estado:state}
 const manifest={id:batch,tenant_id:tenant,kind:bundle.kind,archive_path:'private.gz',archive_sha256:enc.archiveSha256,payload_sha256:enc.payloadSha256,compressed_bytes:enc.compressed.length,uncompressed_bytes:enc.uncompressedBytes,source_xml_bytes:enc.sourceXmlBytes,message_ids:enc.messageIds,attachment_ids:enc.attachmentIds,item_count:1,verified_at:'2026-10-02'}
 const records={medsync_tiss_archive_items:[index],medsync_tiss_archive_batches:[manifest]}
 const calls=[];let file=present?new Blob([corrupt?new Uint8Array(raw.length).fill(99):raw]):null;let status=rowState
 const admin={
  from(table){const filters={};const q={select(){return q},eq(k,v){filters[k]=v;return q},async maybeSingle(){return {data:records[table].find(x=>Object.entries(filters).every(([k,v])=>x[k]===v))||null,error:lookupError?Error('offline'):null}}};return q},
  storage:{from(bucket){return {async download(p){assert.equal(p,bucket==='medsync-tiss-archive'?'private.gz':path);calls.push(['download',bucket]);return bucket==='medsync-tiss-archive'?{data:new Blob([enc.compressed]),error:null}:{data:file,error:file?null:Error('missing')}},async upload(p,bytes,opts){calls.push(['upload',bucket,opts.upsert]);assert.equal(p,path);assert.deepEqual(bytes,raw);file=new Blob([bytes]);return {error:uploadRace?Error('exists'):null}}}}},
  async rpc(name,args){assert.equal(name,'medsync_tiss_archive_restore_rows');assert.deepEqual(args.p_message,message);assert.deepEqual(args.p_attachment,attachment);calls.push(['rpc',args.p_dry_run]);if(!args.p_dry_run&&status==='ready')status='restored';return {data:{state:status,message_id:message.id},error:null}}
 }
 return {admin,index,manifest,raw,item,tenant,hash,batch,calls,records}
}
test('archived exact hash restores bytes and original ID, never overwrites',async()=>{
 const f=await fixture();const r=await restoreArchivedTissByHash(f.admin,f.tenant,f.hash)
 assert.equal(r.id,f.item.message.id);assert.equal(r.duplicate,true);assert.equal(r.duplicate_archive,true)
 assert.deepEqual(f.calls,[['download','medsync-tiss-archive'],['rpc',true],['download','anexos'],['upload','anexos',false],['download','anexos'],['rpc',false]])
})
test('verified existing original is idempotent, never reuploaded',async()=>{
 const f=await fixture({state:'copiado',rowState:'already_present',present:true});assert.equal(await verifyRecoverableItem(f.admin,f.batch,f.item),'already_present')
 assert.ok(!f.calls.some(c=>c[0]==='upload'||c[0]==='rpc'&&c[1]===false))
})
test('archive miss is normal and lookup error fails closed',async()=>{
 const f=await fixture();assert.equal(await restoreArchivedTissByHash(f.admin,id(99),f.hash),null)
 const bad=await fixture({lookupError:true});await assert.rejects(()=>restoreArchivedTissByHash(bad.admin,bad.tenant,bad.hash),/archive_lookup_failed/)
})
test('conflicting source and invalid archive manifest fail before upload',async()=>{
 const f=await fixture({rowState:'conflict'});await assert.rejects(()=>restoreArchivedTissByHash(f.admin,f.tenant,f.hash),/archive_restore_conflict/)
 const g=await fixture();g.manifest.payload_sha256='0'.repeat(64)
 await assert.rejects(()=>loadVerifiedArchive(g.admin,g.batch,g.tenant),/payload_integrity/)
 assert.ok(![...f.calls,...g.calls].some(c=>c[0]==='upload'))
})
test('existing corrupt object is never overwritten or accepted',async()=>{
 const f=await fixture({present:true,corrupt:true});await assert.rejects(()=>restoreArchivedTissByHash(f.admin,f.tenant,f.hash),/archive_source_hash_mismatch/)
 assert.ok(!f.calls.some(c=>c[0]==='upload'||c[0]==='rpc'&&c[1]===false))
})
test('concurrent upload is acceptable only after bytes are independently verified',async()=>{
 const f=await fixture({uploadRace:true});assert.equal((await restoreArchivedTissByHash(f.admin,f.tenant,f.hash)).duplicate,true)
})
test('moving archive is never restored until original Storage cleanup is finalized',async()=>{
 const f=await fixture({state:'movendo'})
 await assert.rejects(()=>restoreArchivedTissByHash(f.admin,f.tenant,f.hash),/archive_move_pending/)
 assert.equal(f.calls.length,0)
})

test('live returns already copied to v1 read from their verified gzip without restoring',async()=>{
  const f=await fixture({state:'copiado',present:true})
  const originalFrom=f.admin.from
  f.admin.from=table=>table===XML_TABLE
    ? {select(){return this},eq(){return this},contains(){return this},not(){return this},maybeSingle:async()=>({data:null})}
    : originalFrom(table)
  const result=await readTissXml(f.admin,f.item.message)
  assert.equal(result.source,'historico')
  assert.deepEqual(new Uint8Array(await result.blob.arrayBuffer()),f.raw)
  assert.deepEqual(f.calls,[['download','medsync-tiss-archive']])
  f.index.attachment_id=id(7)
  assert.equal((await readTissXml(f.admin,f.item.message)).source,'original')
})
