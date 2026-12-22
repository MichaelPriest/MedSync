import { coverageStatus } from './coverage.js'
import { activeAppointment, latestAppointment } from './appointment.js'
import { validateScopedRequests } from './imaging.js'
import { DEMO_APPOINTMENT_RESOURCES, operationalResources, assertRegistryScope, assertOperationalAvailability, peakConcurrent } from './resources.js'
export { DEMO_APPOINTMENT_RESOURCES } from './resources.js'
const fail=code=>{throw new Error(code)}
const localDateFormatter=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'})
export const saoPauloDate=value=>localDateFormatter.format(new Date(value))
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().replace('.000Z','Z')===v.replace('.000Z','Z')
export function resourcesForExam(exam,registry){
  return (registry?operationalResources(registry):DEMO_APPOINTMENT_RESOURCES).filter(r=>r.active&&(exam.workflow==='study'?Boolean(r.modality)&&r.specialty===exam.specialty:!r.modality&&r.specialty===exam.specialty))
}
export function localSlotEvidence(date,time,minutes,resourceId){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!Number.isInteger(minutes)||minutes<15||minutes>180)fail('INTERVALO_INVALIDO')
  const start=new Date(date+'T'+time+':00-03:00')
  if(!Number.isFinite(start.getTime())||saoPauloDate(start)!==date||new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(start)!==time)fail('HORARIO_LOCAL_INVALIDO')
  return {resource:resourceId,startsAt:start.toISOString(),endsAt:new Date(start.getTime()+minutes*60000).toISOString()}
}
export function resolveUniversalSlot(item,evidence,appointmentDate=item.serviceDate,registry){
  if(registry)assertRegistryScope(registry,item)
  const r=resourcesForExam(item.exam,registry).find(r=>r.id===evidence?.resource)
  if(!r)fail(item.exam.workflow==='study'?'EQUIPAMENTO_IMAGEM_INVALIDO':'RECURSO_SETOR_INVALIDO')
  const {startsAt,endsAt}=evidence
  const minutes=(Date.parse(endsAt)-Date.parse(startsAt))/60000
  if(!iso(startsAt)||!iso(endsAt)||!Number.isInteger(minutes)||minutes<15||minutes>180)fail('INTERVALO_INVALIDO')
  if(saoPauloDate(startsAt)!==appointmentDate||saoPauloDate(endsAt)!==appointmentDate)fail('DATA_AGENDA_DIVERGENTE')
  const slot={startsAt,endsAt,resource:r.id,room:r.room,roomId:r.roomId,professional:r.professional,professionalId:r.professionalId,roomCapacity:r.roomCapacity,...(r.modality?{modality:r.modality}:{})}
  assertOperationalAvailability(registry,slot)
  return slot
}
const slotOf=activeAppointment
export function hasUniversalConflict(request,selected,slot,others){
  validateScopedRequests(request,others)
  const roomSlots=[slot]
  for(const other of [request,...others])for(const row of other.items){
    if(other.id===request.id&&row.id===selected.id)continue
    const existing=slotOf(row)
    if(!existing||!(Date.parse(slot.startsAt)<Date.parse(existing.endsAt)&&Date.parse(existing.startsAt)<Date.parse(slot.endsAt)))continue
    if(other.patientRef===request.patientRef||existing.resource===slot.resource||(existing.professionalId??existing.professional)===(slot.professionalId??slot.professional))return true
    if((existing.roomId??existing.room)===(slot.roomId??slot.room))roomSlots.push(existing)
  }
  return peakConcurrent(roomSlots)>(slot.roomCapacity??1)

}
export function universalAgendaOverview(requests,context){
  if(!Array.isArray(requests)||context?.simulated!==true||context.active!==true||context.enabled!==true||!context.actor||!Array.isArray(context.unitIds)||!Array.isArray(context.roles)||!context.roles.includes('RECEPCAO'))fail('ACESSO_AGENDA_NEGADO')
  const ids=new Set(),rows=[]
  for(const req of requests){
    if(req?.simulated!==true||req.tenantId!==context.tenantId||!context.unitIds.includes(req.unitId)||!req.id||ids.has(req.id))fail('ESCOPO_AGENDA_INVALIDO')
    ids.add(req.id)
    for(const item of req.items){
      if(item.simulated!==true||item.tenantId!==req.tenantId||item.unitId!==req.unitId)fail('ESCOPO_AGENDA_INVALIDO')
      const slot=slotOf(item), historySlot=latestAppointment(item)
      const appointmentDate=historySlot?saoPauloDate(historySlot.startsAt):req.serviceDate
      rows.push({requestId:req.id,itemId:item.id,patientRef:req.patientRef,exam:item.exam.name,specialty:item.exam.specialty,payer:item.payer.type,serviceDate:appointmentDate,requestedDate:req.serviceDate,status:item.status,coverage:coverageStatus(item),resource:slot?.resource??null,room:slot?.room??null,professional:slot?.professional??null,professionalId:slot?.professionalId??null,roomId:slot?.roomId??null,startsAt:slot?.startsAt??null,endsAt:slot?.endsAt??null})
    }
  }
  return rows.sort((a,b)=>a.serviceDate.localeCompare(b.serviceDate)||(a.startsAt??'z').localeCompare(b.startsAt??'z')||a.requestId.localeCompare(b.requestId)||a.itemId.localeCompare(b.itemId))
}
export function filterAgendaRows(rows,{date='',from='',until='',specialty='',status='',resource='',professional='',payer=''}={}){
  return rows.filter(r=>(!date||r.serviceDate===date)&&(!from||r.serviceDate>=from)&&(!until||r.serviceDate<=until)&&(!payer||r.payer===payer)&&(!specialty||r.specialty===specialty)&&(!status||(status==='pending'?r.status==='requested'&&!r.startsAt:status==='booked'?Boolean(r.startsAt):r.status===status))&&(!resource||r.resource===resource)&&(!professional||r.professionalId===professional||r.professional===professional))
}
