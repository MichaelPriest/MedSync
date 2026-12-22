import { digest, fromBase64, type Entry } from './tissArchiveBundle.ts'

const fail=(reason:string):never=>{throw Error(reason)}
export function emptyPaymentAllowed(item:Entry){
 const m=item.message,a=item.attachment,meta=m.metadata||{},auto=meta.auto_conciliacao
 if(m.tipo_mensagem!=='DEMONSTRATIVO_PAGAMENTO'||m.status_processamento!=='ignorado'||m.origem!=='webservice'||m.numero_protocolo||m.numero_demonstrativo||m.conciliacao_id||
   meta.classificacao_retorno!=='sem_dados'||meta.coleta_automatica!==true||meta.requer_acao_humana!==false||meta.aplicacao!==undefined||meta.contexto==='clinica'||meta.clinica_lote_id||
   a.conciliacao_id||a.guia_tiss_id||a.glosa_id||a.recurso_id||!auto||auto.criadas!==0||auto.existentes!==0||
   !Array.isArray(auto.conciliacoes)||auto.conciliacoes.length!==0||!Array.isArray(auto.revisao)||auto.revisao.some((r:any)=>!r||r.lote!==null||r.protocolo!==null||Object.keys(r).some(k=>!['lote','protocolo','motivo'].includes(k))))return false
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
