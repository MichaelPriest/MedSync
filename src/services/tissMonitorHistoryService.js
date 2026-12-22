const columns='id, tipo_mensagem, versao_tiss, numero_protocolo, numero_demonstrativo, status_processamento, tentativas, recebido_em, processado_em, erro_processamento, conciliacao_id, metadata'
const todaySaoPaulo=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'America/Sao_Paulo'})
export const tissMonitorIsToday=(dia)=>dia===todaySaoPaulo()

export async function loadTissMonitorDay(client,{tenantId,convenioId,dia,now=Date.now(),limit=500}){
 const inicio=new Date(`${dia}T00:00:00-03:00`),fim=new Date(inicio.getTime()+86400000)
 if(!tenantId||!convenioId||!Number.isFinite(inicio.getTime())||!Number.isInteger(limit)||limit<1||limit>500)throw new Error('Filtro de retornos inválido.')
 // Eligible records are older than 30 days. Retain the fast live-only query
 // for the current operational window, including polling.
 if(inicio.getTime()>=now-30*86400000){
  const {data,error}=await client.from('tiss_mensagens_recebidas').select(columns).eq('tenant_id',tenantId).eq('convenio_id',convenioId)
   .gte('recebido_em',inicio.toISOString()).lt('recebido_em',fim.toISOString())
   .order('recebido_em',{ascending:false}).order('id',{ascending:false}).limit(limit)
  if(error)throw error
  return data||[]
 }
 // A single SQL snapshot merges live and archived IDs before LIMIT. Never
 // silently omit an archived summary from counts/financial exports.
 const {data,error}=await client.rpc('medsync_tiss_monitor_history',{p_tenant:tenantId,p_convenio:convenioId,p_from:inicio.toISOString(),p_until:fim.toISOString(),p_limit:limit})
 if(error)throw error
 const rows=data||[],ids=rows.filter(r=>r.arquivo_historico).map(r=>r.id)
 const archived=new Map()
 for(let i=0;i<ids.length;i+=40){
  const requested=ids.slice(i,i+40)
  const {data:payload,error:failure}=await client.functions.invoke('tiss-archive-read',{body:{mode:'messages',tenant_id:tenantId,message_ids:requested}})
  if(failure)throw new Error('Não foi possível consultar o arquivo histórico. Atualize para tentar novamente.')
  if(!payload?.success||!Array.isArray(payload.mensagens)||payload.mensagens.length!==requested.length)throw new Error('Histórico TISS incompleto.')
  for(const item of payload.mensagens){
   const time=new Date(item?.recebido_em).getTime()
   if(!item||!requested.includes(item.id)||archived.has(item.id)||item.tenant_id!==tenantId||item.convenio_id!==convenioId||
    !(time>=inicio.getTime()&&time<fim.getTime())||item.arquivo_historico!==true)throw new Error('Integridade do histórico TISS não confirmada.')
   archived.set(item.id,item)
  }
 }
 return rows.map(r=>{
  const item=r.arquivo_historico?archived.get(r.id):r.mensagem
  if(!item||item.id!==r.id)throw new Error('Histórico TISS incompleto.')
  return item
 })
}
