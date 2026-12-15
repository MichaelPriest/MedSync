import { configuredProviderCodes, withProviderCode } from './tiss.ts'
import { endpointFor, fetchTiss } from './tissTransport.ts'
import { requestStatusAuthorization } from './tissRequests.ts'
import { loadEffectiveIntegrationConfig } from './tissCredentials.ts'
import { assertTissPayloadBeforeTransport } from './tissSchemaValidation.ts'
import { TISS_PACKAGED_XSD_VERSIONS } from './tissCapabilities.ts'
import { parseClinicalAuthorization } from './tissClinicalResponse.ts'
import { priorAuthEndpoint, validatePriorAuthResponse } from './tissClinicalPriorAuthorization.mjs'
import { persistIncomingXml } from './tissQueue.ts'

const trim=(value:unknown)=>String(value??'').trim()
const now=()=>new Date().toISOString()
const later=(minutes:number)=>new Date(Date.now()+minutes*60000).toISOString()
const scopes=(query:any,row:any)=>query.eq('tenant_id',row.tenant_id).eq('convenio_id',row.convenio_id).eq('unidade_id',row.unidade_id).eq('ambiente',row.ambiente).eq('versao_tiss',row.versao_tiss)
export function approvedClinicalStatusEndpoint(config:any){
 const explicit=trim(config.url_status_autorizacao)
 if(!explicit)throw new Error('STATUS_ENDPOINT_NAO_CONFIGURADO')
 const base=trim(config.url_base)
 const root=base.endsWith('/')?base:base+'/'
 const candidate=new URL(explicit,root)
 const endpoint=priorAuthEndpoint(base,candidate.pathname)
 if(candidate.href!==endpoint||new URL(endpointFor(config,'status_autorizacao'),root).href!==endpoint)throw new Error('STATUS_ENDPOINT_DIVERGENTE')
 return endpoint
}

// Invoked only after the existing worker has verified its internal sync key.
// Polling is deliberately separate from financial processing and original request transmission.
export async function monitorClinicalAuthorizations(admin:any){
 const summary={consultadas:0,atualizadas:0,pendentes:0,erros:0,ignoradas:0}
 const {data:settings,error}=await admin.from('clinica_tiss_autorizacao_endpoints')
  .select('tenant_id,convenio_id,unidade_id,ambiente,versao_tiss,monitoramento_endpoint,monitoramento_intervalo_minutos')
  .not('monitoramento_endpoint','is',null).eq('habilitado',true)
  .order('updated_at',{ascending:true}).limit(100)
 if(error)throw error
 const candidates:any[]=[]
 for(const setting of settings||[]){
  const {data:rows,error:rowsError}=await scopes(admin.from('clinica_tiss_autorizacao_envios').select('id,tenant_id,convenio_id,unidade_id,ambiente,versao_tiss,estado,numero_guia_prestador,codigo_prestador,referencia,retorno,mensagem_id,monitoramento_proxima_consulta,monitoramento_falhas'),setting)
   .eq('estado','solicitada').lte('monitoramento_proxima_consulta',now()).order('monitoramento_proxima_consulta').limit(2)
  if(rowsError){summary.erros++;continue}
  for(const row of rows||[])candidates.push({row,setting})
 }
 candidates.sort((a,b)=>String(a.row.monitoramento_proxima_consulta).localeCompare(String(b.row.monitoramento_proxima_consulta)))
 for(const {row,setting} of candidates.slice(0,3)){
  const interval=Number(setting.monitoramento_intervalo_minutos)
  if(!Number.isInteger(interval)||interval<15||interval>1440){summary.ignoradas++;continue}
  const attempt=now()
  // Move next due date before transport, atomically claiming this specific pending row.
  const {data:claimed,error:claimError}=await scopes(admin.from('clinica_tiss_autorizacao_envios').update({monitoramento_ultima_tentativa:attempt,monitoramento_proxima_consulta:later(interval),monitoramento_estado:'consultando'}),row)
   .eq('id',row.id).eq('estado','solicitada').eq('monitoramento_proxima_consulta',row.monitoramento_proxima_consulta).select('id').maybeSingle()
  if(claimError){summary.erros++;continue}
  if(!claimed){summary.ignoradas++;continue}
  const finish=async(patch:any)=>await scopes(admin.from('clinica_tiss_autorizacao_envios').update(patch),row).eq('id',row.id).eq('monitoramento_ultima_tentativa',attempt)
  try{
   const {data:approved,error:approvalError}=await scopes(admin.from('clinica_tiss_autorizacao_endpoints').select('monitoramento_endpoint,monitoramento_intervalo_minutos,habilitado'),row).maybeSingle()
   if(approvalError||!approved?.habilitado||approved.monitoramento_endpoint!==setting.monitoramento_endpoint||approved.monitoramento_intervalo_minutos!==interval)throw new Error('MONITORAMENTO_REVOGADO')
   const config=await loadEffectiveIntegrationConfig({admin,tenantId:row.tenant_id,convenioId:row.convenio_id,unidadeId:row.unidade_id})
   if(config.ativo!==true||String(config.integration_environment||'PRODUCTION').toUpperCase()!==row.ambiente||!TISS_PACKAGED_XSD_VERSIONS.includes(row.versao_tiss))throw new Error('CONFIGURACAO_INCOMPATIVEL')
   const {data:version,error:versionError}=await admin.rpc('clinica_resolver_versao_tiss',{p_tenant_id:row.tenant_id,p_convenio_id:row.convenio_id,p_data:now().slice(0,10)})
   if(versionError||version?.versao_tiss!==row.versao_tiss||(Array.isArray(config.versoes_aceitas)&&config.versoes_aceitas.length&&!config.versoes_aceitas.includes(row.versao_tiss)))throw new Error('VERSAO_HISTORICA_INDISPONIVEL')
   const {data:channel,error:channelError}=await admin.from('clinica_convenio_configuracoes').select('tiss_modo_envio').eq('tenant_id',row.tenant_id).eq('convenio_id',row.convenio_id).maybeSingle()
   if(channelError||(channel?.tiss_modo_envio||'webservice')!=='webservice')throw new Error('CANAL_INCOMPATIVEL')
   const {data:operator,error:operatorError}=await admin.from('convenios').select('registro_ans,codigo_ans').eq('tenant_id',row.tenant_id).eq('id',row.convenio_id).maybeSingle()
   const ans=trim(operator?.registro_ans||operator?.codigo_ans).replace(/\D/g,'')
   if(operatorError||!ans||ans!==row.referencia?.ans||!trim(row.referencia?.carteira)||!['S','N'].includes(row.referencia?.atendimento_rn))throw new Error('REFERENCIA_DIVERGENTE')
   if(!trim(row.codigo_prestador)||(!configuredProviderCodes(config).some((c:any)=>c.codigo===row.codigo_prestador)&&trim(config.codigo_prestador_operadora)!==row.codigo_prestador))throw new Error('PRESTADOR_HISTORICO_INDISPONIVEL')
   const scoped=withProviderCode({...config,versao_padrao:row.versao_tiss},row.codigo_prestador)
   const endpoint=approvedClinicalStatusEndpoint(scoped)
   if(endpoint!==approved.monitoramento_endpoint)throw new Error('ENDPOINT_ALTERADO_REQUER_HOMOLOGACAO')
   const xml=requestStatusAuthorization(scoped,ans,{numero_guia_prestador:row.numero_guia_prestador,numero_carteira:row.referencia.carteira,atendimento_rn:row.referencia.atendimento_rn})
   if(!assertTissPayloadBeforeTransport({versao_padrao:row.versao_tiss},xml).validated)throw new Error('XSD_INCOMPATIVEL')
   summary.consultadas++
   const response=await fetchTiss(endpoint,scoped,xml,{detectProviderFault:false,preventRedirect:true})
   if(!response.ok)throw new Error('HTTP_SEM_CONFIRMACAO')
   const text=await response.text()
   const receipt=validatePriorAuthResponse(parseClinicalAuthorization(text,row.versao_tiss,{guide:row.numero_guia_prestador,card:row.referencia.carteira,ans}),row.referencia.itens)
   if(row.retorno?.numero_guia_operadora&&row.retorno.numero_guia_operadora!==receipt.numero_guia_operadora)throw new Error('GUIA_OPERADORA_DIVERGENTE')
   const queued=await persistIncomingXml({admin,tenantId:row.tenant_id,convenioId:row.convenio_id,expectedType:'RETORNO_TECNICO_INFORMATIVO',endpoint,httpStatus:response.status,requestedVersion:row.versao_tiss,xml:text,origem:'webservice',metadataExtra:{contexto:'clinica',autorizacao_previa_envio_id:row.id,unidade_id:row.unidade_id,ambiente:row.ambiente,coleta_automatica:true}})
   if(queued.convenio_id!==row.convenio_id||queued.tipo_mensagem!=='RETORNO_TECNICO_INFORMATIVO'||queued.metadata?.autorizacao_previa_envio_id!==row.id)throw new Error('RECIBO_VINCULO_DIVERGENTE')
   if(row.mensagem_id!==queued.id){
    const update=scopes(admin.from('clinica_tiss_autorizacao_envios').update({estado:receipt.status,retorno:receipt,mensagem_id:queued.id,confirmado_em:now()}),row).eq('id',row.id).eq('estado','solicitada').eq('monitoramento_ultima_tentativa',attempt)
    const {data:updated,error:updateError}=await (row.mensagem_id?update.eq('mensagem_id',row.mensagem_id):update.is('mensagem_id',null)).select('id').maybeSingle()
    if(updateError||!updated)throw new Error('RETORNO_ARQUIVADO_CONCORRENCIA')
    summary.atualizadas++
   }
   if(receipt.status==='solicitada')summary.pendentes++
   const {error:finishError}=await finish({monitoramento_estado:'sucesso',monitoramento_falhas:0})
   if(finishError)summary.erros++
  }catch{
   const failures=Math.min(16,Number(row.monitoramento_falhas||0)+1)
   // Backoff only for read-only status checks, never for original submission.
   await finish({monitoramento_estado:'erro',monitoramento_falhas:failures,monitoramento_proxima_consulta:later(Math.min(1440,interval*2**Math.min(failures,6)))})
   summary.erros++
  }
 }
 return summary
}
