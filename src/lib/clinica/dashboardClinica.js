import { diaClinica } from './consultasClinica.js'
import { resumirPrazosInternos } from './auditoriaPrazoInterno.js'
const estados=['agendado','confirmado','presente','atendido','faltou','cancelado']
const pendente=r=>['agendado','confirmado'].includes(r.status)
const cents=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Math.round(Number(v)*100):null
export const ABAS_FATURAMENTO_CLINICA=['guias','auditoria','fechamento','lotes','historico','rejeicoes','config']
export const abaFaturamentoClinica=v=>ABAS_FATURAMENTO_CLINICA.includes(v)?v:'guias'
export function montarAgendaDashboard(agenda,hoje,agora=new Date()){
 const instante=new Date(agora).getTime()
 const totais=Object.fromEntries([...estados,'outros'].map(k=>[k,0]))
 const todos=agenda.filter(r=>diaClinica(r.inicio)===hoje)
 for(const r of todos)totais[estados.includes(r.status)?r.status:'outros']++
 const previstos=todos.filter(pendente)
 const proximos=previstos.filter(r=>Date.parse(r.inicio)>=instante).sort((a,b)=>Date.parse(a.inicio)-Date.parse(b.inicio)||a.id.localeCompare(b.id))
 const atrasados=previstos.filter(r=>Date.parse(r.inicio)<instante).length
 const semProfissional=todos.filter(r=>!['cancelado','faltou'].includes(r.status)&&!r.profissional_id).length
 return {totais,proximos,atrasados,semProfissional,total:todos.length,naoCancelados:todos.length-totais.cancelado}
}
export function montarSerieDashboard(agenda,guias,dias){
 const porDia=new Map(dias.map(data=>[data,{data,dia:new Date(data+'T12:00:00Z').toLocaleDateString('pt-BR',{timeZone:'UTC',day:'2-digit',month:'2-digit'}),agendamentos:0,realizados:0,guias:0,valor:0,semValor:0}]))
 for(const r of agenda){
  const d=porDia.get(diaClinica(r.inicio))
  if(!d||r.status==='cancelado')continue
  d.agendamentos++;if(r.status==='atendido')d.realizados++
 }
 for(const r of guias){
  const d=porDia.get(diaClinica(r.created_at))
  if(!d||r.status==='cancelada')continue
  d.guias++;const v=cents(r.valor_total)
  if(v===null)d.semValor++;else d.valor+=v
 }
 return [...porDia.values()].map(d=>({...d,valor:d.valor/100}))
}
export function montarAuditoriaDashboard(registros,hoje){
 if(registros.some(r=>!r.tratamentoConsultado))throw new Error('Consulta de tratamentos incompleta.')
 const unicos=[...new Map(registros.map(r=>[r.guia.id,r])).values()]
 return {total:unicos.length,prazos:resumirPrazosInternos(unicos,hoje),semResponsavel:unicos.filter(r=>!r.tratamento?.responsavel_id&&r.tratamento?.situacao!=='revisado').length}
}
