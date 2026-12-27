import { archiveSummary } from '../_shared/tissArchiveSummary.ts'
// Read-only archived TISS documents. User JWT + original tenant RLS are required.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.102.1'
import { decodeBundle, isUuid, MAX_ITEMS } from '../_shared/tissArchiveBundle.ts'
import { readVerifiedArchiveMessages } from '../_shared/tissArchiveHistory.ts'
const BUCKET='medsync-tiss-archive'
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'}
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Authorization'}})
Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors})
  if(req.method!=='POST')return json({success:false,error:'Método inválido.'},405)
  const authorization=req.headers.get('Authorization')||''
  if(!authorization.startsWith('Bearer '))return json({success:false,error:'Autenticação necessária.'},401)
  const url=Deno.env.get('SUPABASE_URL')||''
  try{
    const user=createClient(url,Deno.env.get('SUPABASE_ANON_KEY')||'',{auth:{persistSession:false,autoRefreshToken:false},global:{headers:{Authorization:authorization}}})
    const validation=await user.auth.getUser(authorization.slice(7))
    if(validation.error||!validation.data.user)return json({success:false,error:'Autenticação inválida.'},401)
    const body=await req.json().catch(()=>({}))
    if(body.mode==='summary'){
      if(!isUuid(body.tenant_id))return json({success:false,error:'Empresa inválida.'},400)
      const summary=await archiveSummary(user,()=>archiveAdmin(url),body.tenant_id)
      return json({success:true,summary})
    }
    if(body.mode==='messages')return await readMessages(user,url,body)
    if(!isUuid(body.tenant_id)||!isUuid(body.message_id)||!['message','xml'].includes(body.mode))return json({success:false,error:'Solicitação inválida.'},400)
    // This read uses the user's JWT, not service role. RLS is the access gate.
    const lookup=await user.from('medsync_tiss_archive_items').select('*').eq('tenant_id',body.tenant_id).eq('message_id',body.message_id).maybeSingle()
    if(lookup.error)return json({success:false,error:'Não foi possível consultar o arquivo.'},503)
    if(!lookup.data)return json({success:false,error:'Retorno arquivado não encontrado.'},404)
    const record=lookup.data
    const admin=archiveAdmin(url)
    const manifest=await admin.from('medsync_tiss_archive_batches').select('*').eq('id',record.batch_id).eq('tenant_id',record.tenant_id).maybeSingle()
    if(manifest.error||!manifest.data)return json({success:false,error:'Manifesto indisponível.'},503)
    const row=manifest.data
    const object=await admin.storage.from(BUCKET).download(row.archive_path)
    if(object.error||!object.data||object.data.size!==Number(row.compressed_bytes))return json({success:false,error:'Arquivo indisponível.'},503)
    const recovered=await decodeBundle(new Uint8Array(await object.data.arrayBuffer()),row.archive_sha256,row.payload_sha256)
    if(recovered.bundle.batch_id!==row.id||recovered.bundle.tenant_id!==record.tenant_id||recovered.bundle.kind!==row.kind
      ||JSON.stringify(recovered.messageIds)!==JSON.stringify(row.message_ids)||JSON.stringify(recovered.attachmentIds)!==JSON.stringify(row.attachment_ids)
      ||recovered.sourceXmlBytes!==Number(row.source_xml_bytes)||recovered.uncompressedBytes!==Number(row.uncompressed_bytes))return json({success:false,error:'Integridade do arquivo não confirmada.'},503)
    const item=recovered.bundle.items.find(i=>i.message.id===record.message_id&&i.attachment.id===record.attachment_id&&i.message.hash_sha256===record.hash_sha256&&i.message.tenant_id===record.tenant_id)
    if(!item)return json({success:false,error:'Integridade do registro não confirmada.'},503)
    if(body.mode==='xml')return json({success:true,xml_base64:item.xml_base64,xml_bytes:item.xml_bytes,sha256:item.message.hash_sha256})
    // Related operator data is looked up only with the same user's RLS.
    let convenio=null
    if(isUuid(item.message.convenio_id)){
      const result=await user.from('convenios').select('id,nome,registro_ans,codigo_ans').eq('id',item.message.convenio_id).maybeSingle()
      if(!result.error)convenio=result.data
    }
    return json({success:true,mensagem:{...item.message,convenios:convenio,conciliacoes:null,arquivo_historico:true,arquivo_estado:record.arquivo_estado}})
  }catch{
    // Do not log raw XML, tenant information, JWT or Storage paths.
    return json({success:false,error:'Não foi possível verificar o arquivo.'},503)
  }
})

// Explicit message IDs only. All rows must be visible to the user's RLS before
// creating a privileged client. Grouping prevents repeated downloads of one gzip.
async function readMessages(user:any,url:string,body:any){
 if(!isUuid(body.tenant_id)||!Array.isArray(body.message_ids)||body.message_ids.length<1||
  body.message_ids.length>MAX_ITEMS||!body.message_ids.every(isUuid)||
  new Set(body.message_ids.map((id:string)=>id.toLowerCase())).size!==body.message_ids.length)
  return json({success:false,error:'Solicitação inválida.'},400)
 const ids=body.message_ids.map((id:string)=>id.toLowerCase())
 const lookup=await user.from('medsync_tiss_archive_items').select('*').eq('tenant_id',body.tenant_id).in('message_id',ids)
 if(lookup.error)return json({success:false,error:'Não foi possível consultar o arquivo.'},503)
 if(lookup.data?.length!==ids.length)return json({success:false,error:'Retorno arquivado não encontrado.'},404)
 const admin=archiveAdmin(url)
 const messages=await readVerifiedArchiveMessages(admin,body.tenant_id,ids,lookup.data)
 return json({success:true,mensagens:messages})
}

function archiveAdmin(url:string){
  return createClient(url,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'',{auth:{persistSession:false,autoRefreshToken:false}})
}
