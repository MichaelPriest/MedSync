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

// A conservative pilot: zero monetary application, not a claim that a status
// has no business value. A recent live witness and reference checks are SQL-only.
const ROOT_STATUS_KEYS=['tipo','conciliacoes','aplicacoes']
const STATUS_KEYS=['conciliacoes','criterio_vinculo','demonstrativo_importado_id','fonte','glosas_inseridas','guias_atualizadas','guias_encontradas','guias_inseridas','guias_pagamento_status_atualizadas','pagamento_confirmado_status_protocolo','tipo','valor_glosa','valor_liberado','valor_pago_status_protocolo']
const ZERO_STATUS_FIELDS=['guias_inseridas','glosas_inseridas','guias_pagamento_status_atualizadas','valor_pago_status_protocolo','valor_glosa','valor_liberado']
const uuidArray=(v:unknown):v is string[]=>Array.isArray(v)&&v.every(isUuid)
const object=(v:unknown):v is Record<string,any>=>!!v&&typeof v==='object'&&!Array.isArray(v)
export function zeroStatusAllowed(item:Entry,cutoff=new Date(Date.now()-30*86400000).toISOString()){
 const m=item.message,a=item.attachment,meta=m.metadata||{},app=meta.aplicacao
 if(!eligible(m,a,m.tenant_id,'status_processado')||m.origem!=='webservice'||!isUuid(m.convenio_id)||
   !Number.isFinite(Date.parse(m.recebido_em))||Date.parse(m.recebido_em)>=Date.parse(cutoff)||
   !m.numero_protocolo||m.numero_demonstrativo!=null||meta.classificacao_retorno!=='financeiro_valido'||
   meta.contexto==='clinica'||'clinica_lote_id'in meta||String(meta.registro_teste)==='true'||
   meta.tipo_esperado!=='STATUS_PROTOCOLO'||String(meta.http_status)!=='200'||
   !meta.unidade_id||!meta.endpoint||!meta.protocolo_origem||!meta.versao_solicitada||
   a.url!=='medsync-private://anexos/'+m.storage_path||Number(a.tamanho)!==item.xml_bytes||
   item.xml_bytes<1||item.xml_bytes>MAX_XML||!object(app)||app.tipo!=='status_protocolo'||
   Object.keys(app).some(k=>!ROOT_STATUS_KEYS.includes(k))||!uuidArray(app.conciliacoes)||
   !Array.isArray(app.aplicacoes)||!app.aplicacoes.length||
   app.aplicacoes.some((ap:any)=>!object(ap)||Object.keys(ap).some(k=>!STATUS_KEYS.includes(k))||
      ap.tipo!=='status_protocolo'||!uuidArray(ap.conciliacoes)||ZERO_STATUS_FIELDS.some(k=>ap[k]!==0)||
      ap.pagamento_confirmado_status_protocolo!==false||ap.demonstrativo_importado_id!==null))return false
 return !/<!(?:DOCTYPE|ENTITY)\b/i.test(new TextDecoder().decode(fromBase64(item.xml_base64)))
}
// No move or Storage deletion is possible from this pilot. Each exact source is
// read and hashed before the read-only database reference/witness preflight.
export async function checkZeroStatusBatch(admin:any,batchId:string,items:Entry[]){
 if(!validEmptyBatchIds(items.map(i=>i.message.id))||items.length>10||!items.every(i=>zeroStatusAllowed(i)))
  return {state:'ineligible',item_count:0}
 for(let i=0;i<items.length;i+=4){
  const checked=await Promise.all(items.slice(i,i+4).map(async item=>{
   const source=await admin.storage.from('anexos').download(item.message.storage_path)
   if(source.error||!source.data||source.data.size!==item.xml_bytes)return 'source_unavailable'
   return await digest(new Uint8Array(await source.data.arrayBuffer()))===item.message.hash_sha256?'ok':'source_changed'
  }))
  const failure=checked.find(x=>x!=='ok')
  if(failure)return {state:failure,item_count:0}
 }
 const result=await admin.rpc('medsync_tiss_archive_check_zero_status_batch',{p_batch_id:batchId,p_items:items.map(i=>({message:i.message,attachment:i.attachment}))})
 if(result.error)return {state:result.error.code==='57014'?'db_timeout':result.error.code==='55P03'?'busy':'db_rpc_error',item_count:0}
 const state=result.data?.state
 if(typeof state!=='string')fail('status_preflight_failed')
 return {state,item_count:state==='ready'?Number(result.data.item_count):0,relation:result.data.relation}
}
