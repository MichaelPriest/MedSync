import { digest, fromBase64, eligible, isUuid, MAX_ITEMS, MAX_XML, type Entry } from './tissArchiveBundle.ts'

const fail=(reason:string):never=>{throw Error(reason)}
export function validEmptyBatchIds(ids:unknown):ids is string[]{
 return Array.isArray(ids)&&ids.length>=1&&ids.length<=MAX_ITEMS&&ids.every(isUuid)&&new Set(ids.map(id=>id.toLowerCase())).size===ids.length
}
export function emptyPaymentRowsAllowed(m:any,a:any,cutoff:string){
 return eligible(m,a,m.tenant_id,'demonstrativo_sem_dados')&&m.tipo_mensagem==='DEMONSTRATIVO_PAGAMENTO'&&m.origem==='webservice'&&
  typeof m.recebido_em==='string'&&Number.isFinite(Date.parse(m.recebido_em))&&Date.parse(m.recebido_em)<Date.parse(cutoff)&&
  Number(a.tamanho)>0&&Number(a.tamanho)<=MAX_XML&&a.url==='medsync-private://anexos/'+m.storage_path&&emptyPaymentMetadataAllowed(m,a)
}
function emptyPaymentMetadataAllowed(m:any,a:any){
 const meta=m.metadata||{},auto=meta.auto_conciliacao
 if(m.tipo_mensagem!=='DEMONSTRATIVO_PAGAMENTO'||m.status_processamento!=='ignorado'||m.origem!=='webservice'||m.numero_protocolo||m.numero_demonstrativo||m.conciliacao_id||
   meta.classificacao_retorno!=='sem_dados'||meta.coleta_automatica!==true||meta.requer_acao_humana!==false||meta.aplicacao!==undefined||meta.contexto==='clinica'||meta.clinica_lote_id!==undefined||
   a.conciliacao_id||a.guia_tiss_id||a.glosa_id||a.recurso_id||!auto||auto.criadas!==0||auto.existentes!==0||
   !Array.isArray(auto.conciliacoes)||auto.conciliacoes.length!==0||!Array.isArray(auto.revisao)||auto.revisao.some((r:any)=>!r||r.lote!==null||r.protocolo!==null||Object.keys(r).some(k=>!['lote','protocolo','motivo'].includes(k))))return false
 return true
}
export function emptyPaymentAllowed(item:Entry){
 if(!emptyPaymentMetadataAllowed(item.message,item.attachment))return false
 // Inspect structure only. Never log the XML. A real guide, lot, protocol,
 // beneficiary or financial amount tag requires preserving the active record.
 const xml=new TextDecoder().decode(fromBase64(item.xml_base64))
 return !/<(?:[\w.-]+:)?(?:numero(?:Protocolo|Demonstrativo|Lote|LotePrestador|Guia|GuiaPrestador|GuiaOperadora)|valor\w*|beneficiario|dadosBeneficiario|procedimentoRealizado|guias|guiaResumoInternacao|guiaSP-SADT)\b/i.test(xml)
    && !/<!(?:DOCTYPE|ENTITY)\b/i.test(xml)
}
export async function moveEmptyPayment(admin:any,batchId:string,item:Entry,state:string,dryRun:boolean){
 if(!emptyPaymentAllowed(item))return 'ineligible'
 if(state==='arquivado')return 'already_archived'
 if(state==='restaurado')return 'restored_retained'
 const path=item.message.storage_path
 if(state==='copiado'){
  const source=await admin.storage.from('anexos').download(path)
  if(source.error||!source.data||source.data.size!==item.xml_bytes) return 'source_unavailable'
  if(await digest(new Uint8Array(await source.data.arrayBuffer()))!==item.message.hash_sha256)return 'source_changed'
 } else if(state!=='movendo')return 'index_conflict'
 const token=crypto.randomUUID()
 const begin=await admin.rpc('medsync_tiss_archive_begin_empty_move',{p_batch_id:batchId,p_message:item.message,p_attachment:item.attachment,p_claim:token,p_dry_run:dryRun})
 if(begin.error){
  if(begin.error.code==='57014')return 'db_timeout'
  if(begin.error.code==='42501')return 'db_permission'
  if(begin.error.code==='55P03')return 'busy'
  return 'db_rpc_error'
 }
 if(typeof begin.data?.state!=='string')fail('move_begin_failed')
 if(begin.data.state!=='claimed')return begin.data.state
 if(dryRun)fail('dry_run_claimed')
 // No restore can pass while the index is movendo. Remove only the exact
 // verified original path, never any archive object or Storage SQL row.
 const removed=await admin.storage.from('anexos').remove([path])
 if(removed.error)return 'cleanup_pending'
 const finish=await admin.rpc('medsync_tiss_archive_finish_empty_move',{p_batch_id:batchId,p_message_id:item.message.id,p_claim:token,p_path:path})
 if(finish.error||finish.data?.state!=='archived')return 'cleanup_pending'
 return 'archived'
}

// A verified bundle is passed by the authenticated internal handler. Check ALL source
// bytes before claiming anything. SQL then locks, checks links and moves rows atomically.
export async function moveEmptyPaymentBatch(admin:any,batchId:string,items:Entry[],dryRun:boolean){
 if(!validEmptyBatchIds(items.map(i=>i.message.id))||!items.every(emptyPaymentAllowed))return {state:'ineligible',item_count:0}
 const paths=items.map(i=>i.message.storage_path)
 if(new Set(paths).size!==items.length)return {state:'duplicate_item',item_count:0}
 for(let i=0;i<items.length;i+=4){
  const checked=await Promise.all(items.slice(i,i+4).map(async item=>{
   const source=await admin.storage.from('anexos').download(item.message.storage_path)
   if(source.error||!source.data||source.data.size!==item.xml_bytes)return 'source_unavailable'
   return await digest(new Uint8Array(await source.data.arrayBuffer()))===item.message.hash_sha256?'ok':'source_changed'
  }))
  const failure=checked.find(x=>x!=='ok')
  if(failure)return {state:failure,item_count:0}
 }
 const token=crypto.randomUUID()
 const begin=await admin.rpc('medsync_tiss_archive_begin_empty_batch',{p_batch_id:batchId,
  p_items:items.map(i=>({message:i.message,attachment:i.attachment})),p_claim:token,p_dry_run:dryRun})
 if(begin.error)return {state:begin.error.code==='57014'?'db_timeout':begin.error.code==='55P03'?'busy':'db_rpc_error',item_count:0}
 const state=begin.data?.state
 if(typeof state!=='string')fail('batch_begin_failed')
 if(state!=='claimed')return {state,item_count:state==='ready'?Number(begin.data.item_count):0,relation:begin.data.relation}
 if(dryRun||Number(begin.data.item_count)!==items.length)fail('unexpected_batch_claim')
 // Single bounded Storage API call; never touch archive bucket or use Storage SQL writes.
 const removed=await admin.storage.from('anexos').remove(paths)
 if(removed.error)return {state:'cleanup_pending',item_count:items.length,archived:0,pending:items.length}
 let archived=0
 for(let i=0;i<items.length;i+=4){
  const results=await Promise.all(items.slice(i,i+4).map(item=>admin.rpc('medsync_tiss_archive_finish_empty_move',
   {p_batch_id:batchId,p_message_id:item.message.id,p_claim:token,p_path:item.message.storage_path})))
  archived+=results.filter(r=>!r.error&&r.data?.state==='archived').length
 }
 return {state:archived===items.length?'archived':'cleanup_pending',item_count:items.length,archived,pending:items.length-archived}
}
