// Reception form for the isolated synthetic sandbox. No real patient credentials.
import { createRequest } from './reception.js'
import { DEMO_PAYERS } from './demo.js'
export const DEMO_PATIENTS=Object.freeze([
  Object.freeze({id:'demo-patient-001',name:'Paciente demonstrativo A',record:'DEMO-0001',birth:'1990-01-01',document:'Documento fictício A',card:'CARTEIRA-DEMO-A',cns:'CNS-DEMO-A'}),
  Object.freeze({id:'demo-patient-002',name:'Paciente demonstrativo B',record:'DEMO-0002',birth:'1985-06-15',document:'Documento fictício B',card:'CARTEIRA-DEMO-B',cns:'CNS-DEMO-B'}),
  Object.freeze({id:'demo-patient-003',name:'Paciente demonstrativo C',record:'DEMO-0003',birth:'2010-03-20',document:'Documento fictício C',card:'CARTEIRA-DEMO-C',cns:'CNS-DEMO-C'})
])
export const DEMO_REQUESTERS=Object.freeze([
  Object.freeze({id:'demo-requester-1',name:'Solicitante demonstrativo A',register:'CONSELHO-DEMO-A'}),
  Object.freeze({id:'demo-requester-2',name:'Solicitante demonstrativo B',register:'CONSELHO-DEMO-B'})
])
export const ORIGINS=Object.freeze(['Ambulatório','Pronto atendimento','Internação','Externo'])
export const PRIORITIES=Object.freeze(['Rotina','Prioritário'])
export const DOCUMENT_STATES=Object.freeze(['PENDENTE','CONFERIDO_DEMO'])
export const PAYMENT_LABELS=Object.freeze({PARTICULAR:'Particular',CONVENIO:'Convênio',SUS:'SUS'})
const fail=message=>{throw new Error(message)}
export function createAttendance(input,context,catalog,mappings) {
  const patient=DEMO_PATIENTS.find(p=>p.id===input?.patientRef)
  const requester=DEMO_REQUESTERS.find(p=>p.id===input?.requesterRef)
  if(!patient||!requester)fail('Selecione paciente e solicitante demonstrativos.')
  if(!ORIGINS.includes(input.origin)||!PRIORITIES.includes(input.priority)||input.identityConfirmed!==true)fail('Confira identificação, origem e prioridade.')
  if(!Array.isArray(input.items)||!input.items.length)fail('Inclua ao menos um exame.')
  const items=input.items.map(row=>{
    const payer=Object.hasOwn(DEMO_PAYERS,row?.payerType)?DEMO_PAYERS[row.payerType]:null
    if(!payer||!DOCUMENT_STATES.includes(row.documents))fail('Selecione pagador e conferência documental por exame.')
    return {id:row.id,examId:row.examId,payer}
  })
  const request=createRequest({id:input.id,tenantId:input.tenantId,unitId:input.unitId,patientRef:patient.id,requesterRef:requester.id,serviceDate:input.serviceDate,at:input.at,items},context,catalog,mappings)
  return {...request,attendance:{origin:input.origin,priority:input.priority,identityConfirmed:true,patientRecord:patient.record,requesterRegister:requester.register,simulated:true},items:request.items.map((item,i)=>({...item,reception:{documents:input.items[i].documents,coverage:coverageDetails(item.payer.type,patient),...(input.items[i].documents==='CONFERIDO_DEMO'?{documentCheck:{actor:context.actor,at:input.at,simulated:true}}:{})}}))}
}
export function coverageDetails(type,patient) {
  if(type==='PARTICULAR')return {label:'Tabela particular demonstrativa',reference:'Orçamento — sem cobrança'}
  if(type==='CONVENIO')return {label:'Operadora e plano demonstrativos',reference:patient?.card??'Selecione um paciente'}
  if(type==='SUS')return {label:'Regulação / SUS demonstrativo',reference:patient?.cns??'Selecione um paciente'}
  fail('Pagador inválido.')
}
export function summarizeAttendance(requests) {
  return {attendances:requests.length,exams:requests.reduce((n,r)=>n+r.items.length,0),pending:requests.reduce((n,r)=>n+r.items.filter(i=>i.reception?.documents==='PENDENTE').length,0),reviewed:requests.reduce((n,r)=>n+r.items.filter(i=>i.status==='reviewed').length,0)}
}
