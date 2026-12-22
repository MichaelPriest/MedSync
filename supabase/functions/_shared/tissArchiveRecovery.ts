import { decodeBundle, digest, fromBase64, isUuid, type Entry } from './tissArchiveBundle.ts'

const BUCKET='medsync-tiss-archive'
const TABLE='medsync_tiss_archive_items'
const requireOk=(condition:unknown,stage:string)=>{if(!condition)throw Error(stage)}
export async function loadVerifiedArchive(admin:any,batchId:string,tenantId:string){
  requireOk(isUuid(batchId)&&isUuid(tenantId),'invalid_archive_identity')
  const manifest=await admin.from('medsync_tiss_archive_batches').select('*').eq('id',batchId).eq('tenant_id',tenantId).maybeSingle()
  requireOk(!manifest.error&&manifest.data?.verified_at,'archive_manifest_unavailable')
  const row=manifest.data
  const object=await admin.storage.from(BUCKET).download(row.archive_path)
  requireOk(!object.error&&object.data&&object.data.size===Number(row.compressed_bytes),'archive_unavailable')
  const recovered=await decodeBundle(new Uint8Array(await object.data.arrayBuffer()),row.archive_sha256,row.payload_sha256)
  requireOk(recovered.bundle.batch_id===row.id&&recovered.bundle.tenant_id===row.tenant_id&&recovered.bundle.kind===row.kind
    &&JSON.stringify(recovered.messageIds)===JSON.stringify(row.message_ids)
    &&JSON.stringify(recovered.attachmentIds)===JSON.stringify(row.attachment_ids)
    &&recovered.sourceXmlBytes===Number(row.source_xml_bytes)&&recovered.uncompressedBytes===Number(row.uncompressed_bytes)
    &&recovered.bundle.items.length===row.item_count,'archive_manifest_mismatch')
  return recovered.bundle
}
async function rowCheck(admin:any,batchId:string,item:Entry,dryRun:boolean){
  const result=await admin.rpc('medsync_tiss_archive_restore_rows',{p_batch_id:batchId,p_message:item.message,p_attachment:item.attachment,p_dry_run:dryRun})
  requireOk(!result.error&&result.data?.message_id===item.message.id,'archive_restore_row_check_failed')
  return result.data.state
}
async function assertOriginal(admin:any,item:Entry,allowUpload:boolean){
  const bucket=admin.storage.from('anexos')
  let original=await bucket.download(item.message.storage_path)
  if(original.error||!original.data){
    requireOk(allowUpload,'archive_source_unavailable')
    // Never overwrite an existing object, even if another recovery wins the race.
    await bucket.upload(item.message.storage_path,fromBase64(item.xml_base64),{contentType:item.content_type||'application/xml',upsert:false})
    original=await bucket.download(item.message.storage_path)
  }
  requireOk(!original.error&&original.data&&original.data.size===item.xml_bytes,'archive_source_unavailable')
  requireOk(await digest(new Uint8Array(await original.data.arrayBuffer()))===item.message.hash_sha256,'archive_source_hash_mismatch')
}
export async function verifyRecoverableItem(admin:any,batchId:string,item:Entry){
  const state=await rowCheck(admin,batchId,item,true)
  if(state==='already_present')await assertOriginal(admin,item,false)
  return state
}
export async function restoreArchivedTissByHash(admin:any,tenantId:string,hash:string){
  const index=await admin.from(TABLE).select('*').eq('tenant_id',tenantId).eq('hash_sha256',hash).maybeSingle()
  requireOk(!index.error,'archive_lookup_failed')
  if(!index.data)return null
  const record=index.data
  requireOk(record.arquivo_estado!=='movendo','archive_move_pending')
  requireOk(record.tenant_id===tenantId&&record.hash_sha256===hash,'archive_index_mismatch')
  // A live copy disappearing during lookup or an inconsistent index is not
  // permission to create another message with the same source hash.
  const bundle=await loadVerifiedArchive(admin,record.batch_id,tenantId)
  const item=bundle.items.find(i=>i.message.id===record.message_id&&i.attachment.id===record.attachment_id&&i.message.hash_sha256===hash)
  requireOk(item,'archive_item_missing')
  const state=await rowCheck(admin,bundle.batch_id,item!,true)
  requireOk(state==='ready'||state==='already_present','archive_restore_conflict')
  await assertOriginal(admin,item!,state==='ready'&&record.arquivo_estado==='arquivado')
  const finalState=await rowCheck(admin,bundle.batch_id,item!,false)
  requireOk(finalState==='restored'||finalState==='already_present','archive_restore_conflict')
  return {...item!.message,duplicate:true,duplicate_archive:true,hash_sha256:hash}
}
