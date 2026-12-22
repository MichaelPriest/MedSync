// Read-only helpers. The authenticated handler obtains indexes using user RLS;
// the internal diagnostic resolves a single ID after verifying its internal key.
import { loadVerifiedArchive } from './tissArchiveRecovery.ts'
import { fromBase64, isUuid, MAX_ITEMS, type Entry } from './tissArchiveBundle.ts'

const fail=(message:string):never=>{throw new Error(message)}
function matchItem(bundle:any,record:any):Entry{
 const item=bundle.items.find((i:Entry)=>i.message.id===record.message_id&&i.attachment.id===record.attachment_id&&
  i.message.hash_sha256===record.hash_sha256&&i.message.tenant_id===record.tenant_id)
 if(!item)fail('archive_item_missing')
 return item
}
export async function readVerifiedArchiveMessages(admin:any,tenantId:string,ids:string[],records:any[],load=loadVerifiedArchive){
 if(!isUuid(tenantId)||!Array.isArray(ids)||ids.length<1||ids.length>MAX_ITEMS||!ids.every(isUuid)||
  new Set(ids).size!==ids.length||records.length!==ids.length)fail('archive_selection_invalid')
 const wanted=new Set(ids),seen=new Set<string>(),groups=new Map<string,any[]>()
 for(const record of records){
  if(record.tenant_id!==tenantId||!wanted.has(record.message_id)||seen.has(record.message_id)||!isUuid(record.batch_id))fail('archive_selection_mismatch')
  seen.add(record.message_id)
  const group=groups.get(record.batch_id)||[];group.push(record);groups.set(record.batch_id,group)
 }
 const messages=new Map<string,any>();let bytes=0
 // Decode one bundle at a time. Return just row snapshots, never the XML bytes.
 for(const [batchId,group] of groups){
  const bundle=await load(admin,batchId,tenantId)
  for(const record of group){
   const item=matchItem(bundle,record)
   const msg={...item.message,arquivo_historico:true,arquivo_estado:record.arquivo_estado}
   bytes+=new TextEncoder().encode(JSON.stringify(msg)).length
   if(bytes>5*1024*1024)fail('archive_response_limit')
   messages.set(record.message_id,msg)
  }
 }
 return ids.map(id=>messages.get(id))
}
export async function readArchivedDiagnostic(admin:any,messageId:string,load=loadVerifiedArchive){
 if(!isUuid(messageId))fail('archive_selection_invalid')
 const result=await admin.from('medsync_tiss_archive_items').select('*').eq('message_id',messageId)
  .in('arquivo_estado',['movendo','arquivado']).maybeSingle()
 if(result.error)fail('archive_lookup_failed')
 if(!result.data)return null
 const record=result.data
 const bundle=await load(admin,record.batch_id,record.tenant_id)
 const item=matchItem(bundle,record)
 // Same decoding as Blob.text() for original diagnostic.
 return {queue:item.message,xml:new TextDecoder().decode(fromBase64(item.xml_base64))}
}
