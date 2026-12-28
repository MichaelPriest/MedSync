import { xmlPackJob, probeXmlPack } from '../_shared/tissXmlPackWorker.ts'
import { zeroStatusAllowed, moveEmptyPayment, moveEmptyPaymentBatch, emptyPaymentAllowed, emptyPaymentRowsAllowed, validEmptyBatchIds, checkZeroStatusBatch } from '../_shared/tissArchiveMove.ts'
import { restoreArchivedTissByHash, verifyRecoverableItem } from '../_shared/tissArchiveRecovery.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'
import { digest, toBase64, encodeBundle, decodeBundle, eligible, kinds, isUuid, MAX_ITEMS, MAX_XML, type Bundle, type Kind, type Entry } from '../_shared/tissArchiveBundle.ts'

const BUCKET='medsync-tiss-archive'
const manifestTable='medsync_tiss_archive_batches'
const json=(data: unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
class SafeFailure extends Error {}
const requireOk=(condition:unknown,stage:string)=>{if(!condition) throw new SafeFailure(stage)}
const publicMetrics=(row:any)=>({success:true,batch_id:row.id,kind:row.kind,item_count:row.item_count,source_xml_bytes:row.source_xml_bytes,uncompressed_bytes:row.uncompressed_bytes,compressed_bytes:row.compressed_bytes,verified_at:row.verified_at})
async function checkStored(admin:any,row:any){
  const {data,error}=await admin.storage.from(BUCKET).download(row.archive_path)
  requireOk(!error && data,'archive_download_failed')
  const bytes=new Uint8Array(await data.arrayBuffer())
  requireOk(bytes.length===Number(row.compressed_bytes),'archive_size_mismatch')
  const recovered=await decodeBundle(bytes,row.archive_sha256,row.payload_sha256)
  requireOk(recovered.bundle.batch_id===row.id && recovered.bundle.tenant_id===row.tenant_id && recovered.bundle.kind===row.kind
    && JSON.stringify(recovered.messageIds)===JSON.stringify(row.message_ids)
    && JSON.stringify(recovered.attachmentIds)===JSON.stringify(row.attachment_ids)
    && recovered.sourceXmlBytes===Number(row.source_xml_bytes)
    && recovered.uncompressedBytes===Number(row.uncompressed_bytes)
    && recovered.bundle.items.length===row.item_count,'manifest_mismatch')
  return recovered
}
async function indexCopy(admin:any,row:any,recovered:any){
  const items=recovered.bundle.items.map((i:any)=>({message_id:i.message.id,tenant_id:i.message.tenant_id,batch_id:row.id,attachment_id:i.attachment.id,convenio_id:i.message.convenio_id,tipo_mensagem:i.message.tipo_mensagem,status_processamento:i.message.status_processamento,versao_tiss:i.message.versao_tiss,numero_protocolo:i.message.numero_protocolo,numero_demonstrativo:i.message.numero_demonstrativo,hash_sha256:i.message.hash_sha256,recebido_em:i.message.recebido_em,processado_em:i.message.processado_em,classificacao_retorno:i.message.metadata.classificacao_retorno}))
  const result=await admin.from('medsync_tiss_archive_items').upsert(items,{onConflict:'message_id',ignoreDuplicates:true})
  requireOk(!result.error,'archive_index_write_failed')
}
Deno.serve(async(req:Request)=>{
  if(req.method!=='POST') return json({success:false,error:'method_not_allowed'},405)
  const key=(req.headers.get('x-medsync-sync-key')||'').trim()
  if(key.length<32) return json({success:false,error:'unauthorized'},401)
  try{
    const admin=createClient(Deno.env.get('SUPABASE_URL')||'',Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'',{auth:{persistSession:false,autoRefreshToken:false}})
    const auth=await admin.rpc('verify_tiss_sync_key',{p_key:key})
    if(auth.error||auth.data!==true) return json({success:false,error:'unauthorized'},403)
    const body=await req.json().catch(()=>({}))
    if(body.mode==='probe_xml_pack')return json(await probeXmlPack(admin,body.pack_id))
    if(body.mode==='xml_pack'){
      try{return json(await xmlPackJob(admin,body))}
      catch(err){
        const stage=err instanceof Error?err.message:''
        const safe=['bad_lease','bucket_unsafe','source_snapshot','bad_entry','source_hash','source_download',
          'upload_failed','read_failed','gzip_hash','xml_hash','payload_limit','not_approved','live_message_changed',
          'live_object_changed','cleanup_pending','reader_failed','bad_directory','bad_manifest','bad_size']
        return json({success:false,error:safe.includes(stage)?stage:'pack_failed'})
      }
    }
    if(['check_empty_batch_move','move_empty_batch','check_zero_status_batch_move'].includes(body.mode)){
      const statusPreflight=body.mode==='check_zero_status_batch_move'
      if(!isUuid(body.batch_id)||!validEmptyBatchIds(body.message_ids)||(statusPreflight&&body.message_ids.length>10))return json({success:false,error:'invalid_batch_ids'},400)
      const found=await admin.from(manifestTable).select('*').eq('id',body.batch_id).maybeSingle()
      requireOk(!found.error&&found.data?.kind===(statusPreflight?'status_processado':'demonstrativo_sem_dados'),'invalid_empty_batch')
      const row=found.data
      const recovered=await checkStored(admin,row)
      const selected=recovered.bundle.items.filter(i=>body.message_ids.includes(i.message.id))
      requireOk(selected.length===body.message_ids.length,'archive_item_missing')
      const indexed=await admin.from('medsync_tiss_archive_items').select('message_id,arquivo_estado,batch_id').eq('batch_id',row.id).in('message_id',body.message_ids)
      requireOk(!indexed.error&&indexed.data?.length===selected.length&&indexed.data.every((i:any)=>i.arquivo_estado==='copiado'),'archive_index_mismatch')
      const result=statusPreflight?await checkZeroStatusBatch(admin,row.id,selected):await moveEmptyPaymentBatch(admin,row.id,selected,body.mode==='check_empty_batch_move')
      return json({success:true,...result,batch_id:row.id})
    }
    if(['check_empty_move','move_empty','restore_empty_pilot'].includes(body.mode)){
      if(!isUuid(body.batch_id)||!isUuid(body.message_id))return json({success:false,error:'invalid_item'},400)
      const found=await admin.from(manifestTable).select('*').eq('id',body.batch_id).maybeSingle()
      requireOk(!found.error&&found.data,'manifest_read_failed')
      const row=found.data
      const recovered=await checkStored(admin,row)
      const item=recovered.bundle.items.find(i=>i.message.id===body.message_id)
      requireOk(item&&item.message.tipo_mensagem==='DEMONSTRATIVO_PAGAMENTO','invalid_empty_payment')
      const indexed=await admin.from('medsync_tiss_archive_items').select('arquivo_estado,batch_id').eq('message_id',body.message_id).eq('tenant_id',row.tenant_id).maybeSingle()
      requireOk(!indexed.error&&indexed.data?.batch_id===row.id,'archive_index_mismatch')
      if(body.mode==='restore_empty_pilot'){
        requireOk(indexed.data.arquivo_estado==='arquivado','not_archived')
        const restored=await restoreArchivedTissByHash(admin,row.tenant_id,item!.message.hash_sha256)
        requireOk(restored?.id===item!.message.id,'restore_failed')
        return json({success:true,state:'restored',message_id:item!.message.id})
      }
      const state=await moveEmptyPayment(admin,row.id,item!,indexed.data.arquivo_estado,body.mode==='check_empty_move')
      return json({success:true,state,message_id:item!.message.id})
    }
    if(body.mode==='verify'||body.mode==='check_restore'){
      if(!isUuid(body.batch_id))return json({success:false,error:'invalid_batch'},400)
      const {data:row,error}=await admin.from(manifestTable).select('*').eq('id',body.batch_id).maybeSingle()
      requireOk(!error,'manifest_read_failed')
      if(!row)return json({success:false,error:'batch_not_found'},404)
      const recovered=await checkStored(admin,row)
      if(body.mode==='check_restore'){
        const states:Record<string,number>={}
        for(let i=0;i<recovered.bundle.items.length;i+=4){
          const result=await Promise.all(recovered.bundle.items.slice(i,i+4).map(item=>verifyRecoverableItem(admin,row.id,item)))
          for(const state of result)states[state]=(states[state]||0)+1
        }
        return json({...publicMetrics(row),restore_checks:states})
      }
      return json(publicMetrics(row))
    }
    const statusCopy=body.mode==='copy_zero_status_batch'||body.mode==='preview_zero_status_batch'
    const emptyCopy=body.mode==='copy_empty_batch'
    const explicit=emptyCopy||statusCopy
    if(statusCopy&&(!validEmptyBatchIds(body.message_ids)||body.message_ids.length>10))
      return json({success:false,error:'invalid_status_ids'},400)
    if(!explicit&&(body.mode!=='copy_pilot'||!kinds.includes(body.kind))) return json({success:false,error:'invalid_mode'},400)
    if(explicit&&!validEmptyBatchIds(body.message_ids))return json({success:false,error:'invalid_batch_ids'},400)
    const kind=(statusCopy?'status_processado':emptyCopy?'demonstrativo_sem_dados':body.kind) as Kind
    // Deliberately one pilot per kind. No purge/restore/write to source tables.
    if(!explicit){
      const existing=await admin.from(manifestTable).select('*').eq('kind',kind).limit(1).maybeSingle()
      requireOk(!existing.error,'manifest_read_failed')
      if(existing.data){const recovered=await checkStored(admin,existing.data);await indexCopy(admin,existing.data,recovered);return json({...publicMetrics(existing.data),existing:true})}
    }else{
      const indexed=await admin.from('medsync_tiss_archive_items').select('message_id').in('message_id',body.message_ids)
      requireOk(!indexed.error,'archive_index_read_failed')
      if(indexed.data?.length)return json({success:false,error:'already_indexed'},409)
    }
    const cutoff=new Date(Date.now()-30*86400000).toISOString()
    let query=admin.from('tiss_mensagens_recebidas').select('*').eq('metadata->>coleta_automatica','true')
      .eq('metadata->>requer_acao_humana','false').is('conciliacao_id',null).is('erro_processamento',null).lt('recebido_em',cutoff)
    query=kind==='status_processado'?query.eq('tipo_mensagem','STATUS_PROTOCOLO').eq('status_processamento','processado')
      :query.in('tipo_mensagem',['DEMONSTRATIVO_ANALISE_CONTA','DEMONSTRATIVO_PAGAMENTO']).eq('status_processamento','ignorado').eq('metadata->>classificacao_retorno','sem_dados')
    if(explicit)query=query.in('id',body.message_ids)
    if(emptyCopy)query=query.eq('tipo_mensagem','DEMONSTRATIVO_PAGAMENTO').eq('origem','webservice').is('numero_protocolo',null).is('numero_demonstrativo',null)
    const {data:candidates,error:readError}=await query.limit(MAX_ITEMS)
    requireOk(!readError,'candidate_read_failed')
    if(explicit)requireOk(candidates?.length===body.message_ids.length,'candidate_mismatch')
    if(!candidates?.length) return json({success:true,item_count:0,originals_retained:true})
    const tenant=candidates[0].tenant_id
    const messages=candidates.filter((m:any)=>m.tenant_id===tenant && isUuid(m.metadata?.anexo_id))
    requireOk(messages.length>0,'no_valid_candidates')
    const attachments=await admin.from('anexos').select('*').eq('tenant_id',tenant).in('id',messages.map((m:any)=>m.metadata.anexo_id))
    requireOk(!attachments.error,'attachment_read_failed')
    const byId=new Map((attachments.data||[]).map((a:any)=>[a.id,a]))
    const eligibleMessages=messages.filter((m:any)=>{const a=byId.get(m.metadata.anexo_id);return a&&eligible(m,a,tenant,kind)&&Number(a.tamanho)>0&&Number(a.tamanho)<=MAX_XML})
    requireOk(eligibleMessages.length>0,'no_eligible_candidates')
    if(explicit)requireOk(eligibleMessages.length===body.message_ids.length,'ineligible_batch_item')
    if(emptyCopy)requireOk(eligibleMessages.every((m:any)=>emptyPaymentRowsAllowed(m,byId.get(m.metadata.anexo_id),cutoff)),'ineligible_batch_item')
    const items:Entry[]=[]
    for(let i=0;i<eligibleMessages.length;i+=4){
      const page=await Promise.all(eligibleMessages.slice(i,i+4).map(async(m:any)=>{
        const a=byId.get(m.metadata.anexo_id) as any
        const xml=await admin.storage.from('anexos').download(m.storage_path)
        requireOk(!xml.error&&xml.data,'source_download_failed')
        requireOk(xml.data.size<=MAX_XML,'xml_size_limit')
        const bytes=new Uint8Array(await xml.data.arrayBuffer())
        requireOk(await digest(bytes)===m.hash_sha256,'source_hash_mismatch')
        const item={message:m,attachment:a,xml_base64:toBase64(bytes),xml_bytes:bytes.length,content_type:xml.data.type||'application/xml'}
        if(statusCopy)requireOk(zeroStatusAllowed(item,cutoff),'ineligible_status')
        if(emptyCopy)requireOk(emptyPaymentAllowed(item),'xml_contains_business_data')
        return item
      }))
      items.push(...page)
    }
    const batchId=crypto.randomUUID()
    const bundle:Bundle={format:'medsync-tiss-archive-v1',batch_id:batchId,tenant_id:tenant,kind,items}
    const encoded=await encodeBundle(bundle)
    if(body.mode==='preview_zero_status_batch'){
      const verified=await decodeBundle(encoded.compressed,encoded.archiveSha256,encoded.payloadSha256)
      requireOk(verified.messageIds.length===items.length,'preview_mismatch')
      return json({success:true,preview:true,originals_retained:true,item_count:items.length,
        source_xml_bytes:encoded.sourceXmlBytes,uncompressed_bytes:encoded.uncompressedBytes,compressed_bytes:encoded.compressed.length})
    }
    const buckets=await admin.storage.listBuckets()
    requireOk(!buckets.error,'bucket_check_failed')
    const bucket=buckets.data?.find((b:any)=>b.id===BUCKET)
    if(bucket)requireOk(bucket.public===false,'archive_bucket_not_private')
    else{
      const created=await admin.storage.createBucket(BUCKET,{public:false,fileSizeLimit:24*1024*1024,allowedMimeTypes:['application/gzip']})
      requireOk(!created.error,'bucket_create_failed')
    }
    const path=tenant+'/'+kind+'/'+batchId+'.json.gz'
    const uploaded=await admin.storage.from(BUCKET).upload(path,encoded.compressed,{contentType:'application/gzip',upsert:false})
    requireOk(!uploaded.error,'archive_upload_failed')
    const row={id:batchId,tenant_id:tenant,kind,archive_path:path,archive_sha256:encoded.archiveSha256,payload_sha256:encoded.payloadSha256,
      message_ids:encoded.messageIds,attachment_ids:encoded.attachmentIds,item_count:items.length,source_xml_bytes:encoded.sourceXmlBytes,
      uncompressed_bytes:encoded.uncompressedBytes,compressed_bytes:encoded.compressed.length,verified_at:new Date().toISOString()}
    // Re-download the persisted object and verify each original XML hash, both container hashes, and manifest.
    const recovered=await checkStored(admin,row)
    if(emptyCopy){
      const registered=await admin.rpc('medsync_tiss_archive_register_empty_copy',{p_manifest:row,p_items:recovered.bundle.items.map(i=>({message:i.message,attachment:i.attachment}))})
      // Even if registration fails, preserve the verified copy for reconciliation.
      // No object deletion is allowed in the copy route.
      requireOk(!registered.error&&registered.data?.state==='registered','archive_register_failed')
    }else{
      const saved=await admin.from(manifestTable).insert(row)
      requireOk(!saved.error,'manifest_write_failed')
      await indexCopy(admin,row,recovered)
      if(statusCopy){
        const indexed=await admin.from('medsync_tiss_archive_items').select('message_id')
          .eq('tenant_id',tenant).eq('batch_id',batchId).in('message_id',encoded.messageIds)
        requireOk(!indexed.error&&indexed.data?.length===items.length,'status_index_conflict')
        return json({...publicMetrics(row),originals_retained:true})
      }
    }
    return json(publicMetrics(row))
  }catch(error){
    // Never expose XML, credentials, tenant identifiers, path, or upstream error details in logs.
    const stage=error instanceof SafeFailure?error.message:'archive_verification_failed'
    return json({success:false,error:stage},500)
  }
})
