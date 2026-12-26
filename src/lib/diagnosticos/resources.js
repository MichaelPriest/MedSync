// Synthetic scoped operational master data. No hospital credentials, storage or equipment connections.
import { SPECIALTIES } from './domain.js'
import { DEMO_IMAGING_RESOURCES } from './imaging.js'
import { activeAppointment } from './appointment.js'
const fail=code=>{throw new Error(code)}
const resource=(id,specialty,name,room,professional)=>({id,specialty,name,room,professional})
const seeds=[
  ...DEMO_IMAGING_RESOURCES.map((r,i)=>({...r,specialty:'RIS',professional:'Profissional de imagem demo '+(i<2?'A':i)})),
  resource('demo-lab-a','LIS','Coleta A','Sala de coleta A','Profissional de coleta demo A'),
  resource('demo-lab-b','LIS','Coleta B','Sala de coleta B','Profissional de coleta demo A'),
  resource('demo-pat','PATOLOGIA','Recepção de material','Sala de patologia demo','Profissional de patologia demo'),
  resource('demo-card','CARDIOLOGIA','Cardiologia','Sala cardiológica demo','Profissional de cardiologia demo'),
  resource('demo-graf','METODOS_GRAFICOS','Métodos gráficos','Sala gráfica demo','Profissional de métodos gráficos demo'),
  resource('demo-endo','ENDOSCOPIA','Endoscopia','Sala de endoscopia demo','Profissional de endoscopia demo'),
  resource('demo-esp','ESPECIALIZADOS','Exames especializados','Sala de especializados demo','Profissional de especializados demo')
]
export const DEMO_MODALITIES=Object.freeze(['RX','CT','MR','US','MG','DX'])
export const BLOCK_REASONS=Object.freeze({MAINTENANCE:'Manutenção demonstrativa',UNAVAILABLE:'Indisponibilidade demonstrativa',ADMIN:'Bloqueio administrativo'})
export const RESOURCE_KINDS=Object.freeze({rooms:'Sala',professionals:'Profissional / equipe',resources:'Equipamento / recurso'})
const text=v=>typeof v==='string'&&v.trim().length>0
const iso=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().replace('.000Z','Z')===v.replace('.000Z','Z')
const dateKey=v=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(v))
export const operationalTime=v=>new Intl.DateTimeFormat('en-GB',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(v))
const weekdays=()=>[0,1,2,3,4,5,6]
const defaultHours=()=>({days:weekdays(),start:'00:00',end:'23:59'})
const named=(id,name)=>({id,name,active:true,hours:defaultHours()})
export function initializeOperationalRegistry(scope){
  if(!text(scope?.tenantId)||!text(scope?.unitId))fail('ESCOPO_RECURSO_INVALIDO')
  const rooms=[...new Set(seeds.map(r=>r.room))].map((name,i)=>({...named('demo-room-'+(i+1),name),capacity:1}))
  const professionals=[...new Set(seeds.map(r=>r.professional))].map((name,i)=>named('demo-prof-'+(i+1),name))
  const resources=seeds.map(r=>({...named(r.id,r.name),specialty:r.specialty,modality:r.modality??null,roomId:rooms.find(x=>x.name===r.room).id,professionalId:professionals.find(x=>x.name===r.professional).id}))
  return {tenantId:scope.tenantId,unitId:scope.unitId,simulated:true,revision:1,nextNumber:1,rooms,professionals,resources,blocks:[],events:[]}
}
export function assertRegistryScope(registry,scope){
  if(registry?.simulated!==true||registry.tenantId!==scope?.tenantId||registry.unitId!==scope?.unitId||!Number.isSafeInteger(registry.revision))fail('ESCOPO_RECURSO_INVALIDO')
}
function requireAdmin(registry,context){
  if(context?.simulated!==true||context.enabled!==true||context.active!==true||!text(context.actor)||registry.tenantId!==context.tenantId||!Array.isArray(context.unitIds)||!context.unitIds.includes(registry.unitId)||!Array.isArray(context.roles)||!context.roles.includes('ADMIN_CONFIG'))fail('ACESSO_RECURSO_NEGADO')
  assertRegistryScope(registry,registry)
}
export function operationalResources(registry){
  return registry.resources.map(r=>{
    const room=registry.rooms.find(x=>x.id===r.roomId),professional=registry.professionals.find(x=>x.id===r.professionalId)
    if(!room||!professional)fail('VINCULO_RECURSO_INVALIDO')
    return {...r,room:room.name,professional:professional.name,roomCapacity:room.capacity,active:r.active&&room.active&&professional.active}
  })
}
export const DEMO_APPOINTMENT_RESOURCES=Object.freeze(operationalResources(initializeOperationalRegistry({tenantId:'fixture',unitId:'fixture'})).map(r=>Object.freeze(r)))
export function localBlockInterval(fromDate,fromTime,untilDate,untilTime){
  const toIso=(date,time)=>{
    if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))fail('BLOQUEIO_INVALIDO')
    const parsed=new Date(date+'T'+time+':00-03:00')
    if(!Number.isFinite(parsed.getTime())||dateKey(parsed)!==date||operationalTime(parsed)!==time)fail('BLOQUEIO_INVALIDO')
    return parsed.toISOString()
  }
  const startsAt=toIso(fromDate,fromTime),endsAt=toIso(untilDate,untilTime)
  if(startsAt>=endsAt)fail('BLOQUEIO_INVALIDO')
  return {startsAt,endsAt}
}
const overlap=(a,b)=>Date.parse(a.startsAt)<Date.parse(b.endsAt)&&Date.parse(b.startsAt)<Date.parse(a.endsAt)
export function peakConcurrent(slots){
  const points=slots.flatMap(s=>[[Date.parse(s.startsAt),1],[Date.parse(s.endsAt),-1]]).sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  let active=0,peak=0
  for(const [,delta] of points){active+=delta;peak=Math.max(peak,active)}
  return peak
}
function validateHours(hours){
  const time=/^([01]\d|2[0-3]):[0-5]\d$/
  if(!Array.isArray(hours?.days)||!hours.days.length||hours.days.some(d=>!Number.isInteger(d)||d<0||d>6)||new Set(hours.days).size!==hours.days.length||!time.test(hours.start)||!time.test(hours.end)||hours.start>=hours.end)fail('HORARIO_FUNCIONAMENTO_INVALIDO')
  return {days:[...hours.days].sort((a,b)=>a-b),start:hours.start,end:hours.end}
}
const entityFor=(registry,kind,id)=>registry[kind]?.find(x=>x.id===id)
function matchesBlock(block,slot){
  return (block.kind==='resources'?slot.resource===block.targetId:block.kind==='rooms'?slot.roomId===block.targetId:slot.professionalId===block.targetId)&&overlap(block,slot)
}
export function assertOperationalAvailability(registry,slot){
  if(!registry)return
  const targets=[entityFor(registry,'resources',slot.resource),entityFor(registry,'rooms',slot.roomId),entityFor(registry,'professionals',slot.professionalId)]
  if(targets.some(t=>!t?.active))fail('RECURSO_INATIVO')
  const date=dateKey(slot.startsAt),weekday=new Date(date+'T00:00:00Z').getUTCDay(),start=operationalTime(slot.startsAt),end=operationalTime(slot.endsAt)
  if(date!==dateKey(slot.endsAt)||targets.some(t=>!t.hours.days.includes(weekday)||start<t.hours.start||end>t.hours.end))fail('FORA_HORARIO_FUNCIONAMENTO')
  if(registry.blocks.some(b=>b.active&&matchesBlock(b,slot)))fail('RECURSO_BLOQUEADO')
}
function bookedSlots(registry,requests){
  if(!Array.isArray(requests))fail('AGENDA_INVALIDA')
  const ids=new Set(),slots=[]
  for(const req of requests){
    if(req?.simulated!==true||req.tenantId!==registry.tenantId||req.unitId!==registry.unitId||!req.id||ids.has(req.id))fail('ESCOPO_AGENDA_INVALIDO')
    ids.add(req.id)
    for(const item of req.items){
      if(item.simulated!==true||item.tenantId!==registry.tenantId||item.unitId!==registry.unitId)fail('ESCOPO_AGENDA_INVALIDO')
      const s=activeAppointment(item)
      if(s)slots.push(s)
    }
  }
  return slots
}
function validateBookings(registry,slots){
  for(const slot of slots){
    const r=entityFor(registry,'resources',slot.resource)
    if(!r||r.roomId!==slot.roomId||r.professionalId!==slot.professionalId||(r.modality??null)!==(slot.modality??null))fail('RESERVA_EXISTENTE_IMPEDE_ALTERACAO')
    try{assertOperationalAvailability(registry,slot)}catch{fail('RESERVA_EXISTENTE_IMPEDE_ALTERACAO')}
  }
  for(const room of registry.rooms)if(peakConcurrent(slots.filter(s=>s.roomId===room.id))>room.capacity)fail('RESERVA_EXISTENTE_IMPEDE_ALTERACAO')
}
const normalizeName=v=>v.replace(/^DEMO · /i,'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase()
const demoName=v=>{
  if(!text(v)||v.trim().length>65||Array.from(v).some(ch=>ch.charCodeAt(0)<32))fail('NOME_RECURSO_INVALIDO')
  return v.trim().startsWith('DEMO · ')?v.trim():'DEMO · '+v.trim()
}
export function updateOperationalRegistry(registry,command,context,requests=[]){
  requireAdmin(registry,context)
  if(command?.expectedRevision!==registry.revision)fail('REVISAO_CONCORRENTE')
  if(command.confirmed!==true||!iso(command.at)||registry.events.some(e=>Date.parse(e.at)>Date.parse(command.at)))fail('ALTERACAO_RECURSO_INVALIDA')
  const slots=bookedSlots(registry,requests),next=structuredClone(registry)
  const kind=command.kind,action=command.action
  let targetId=command.id,before=null,after=null
  if(action==='unblock'){
    const block=next.blocks.find(b=>b.id===targetId&&b.active)
    if(!block)fail('BLOQUEIO_INEXISTENTE')
    before=structuredClone(block);block.active=false;after=structuredClone(block)
  }else{
    if(!Object.hasOwn(RESOURCE_KINDS,kind))fail('TIPO_RECURSO_INVALIDO')
    if(action==='block'){
      if(!entityFor(next,kind,targetId)||!Object.hasOwn(BLOCK_REASONS,command.reason)||!iso(command.startsAt)||!iso(command.endsAt)||Date.parse(command.startsAt)>=Date.parse(command.endsAt)||next.blocks.length>=500)fail('BLOQUEIO_INVALIDO')
      const block={id:'demo-block-'+next.nextNumber++,kind,targetId,startsAt:command.startsAt,endsAt:command.endsAt,reason:command.reason,active:true}
      if(next.blocks.some(b=>b.active&&b.kind===kind&&b.targetId===targetId&&overlap(b,block)))fail('BLOQUEIO_SOBREPOSTO')
      next.blocks.push(block);after=structuredClone(block)
    }else if(action==='create'||action==='edit'){
      const old=action==='edit'?entityFor(next,kind,targetId):null
      if(action==='edit'&&!old||action==='create'&&next[kind].length>=200||typeof command.active!=='boolean')fail('CADASTRO_RECURSO_INVALIDO')
      before=old?structuredClone(old):null
      const name=old&&command.name===old.name?old.name:demoName(command.name)
      if(next[kind].some(x=>x.id!==targetId&&normalizeName(x.name)===normalizeName(name)))fail('RECURSO_DUPLICADO')
      const updated={id:old?.id??'demo-'+kind+'-'+next.nextNumber++,name,active:command.active,hours:validateHours(command.hours)}
      if(kind==='rooms'){
        if(!Number.isInteger(command.capacity)||command.capacity<1||command.capacity>4)fail('CAPACIDADE_INVALIDA')
        updated.capacity=command.capacity
      }
      if(kind==='resources'){
        if(!SPECIALTIES.includes(command.specialty)||!(command.specialty==='RIS'?DEMO_MODALITIES.includes(command.modality):['LIS','PATOLOGIA'].includes(command.specialty)?command.modality===null:command.modality===null||DEMO_MODALITIES.includes(command.modality))||!entityFor(next,'rooms',command.roomId)||!entityFor(next,'professionals',command.professionalId))fail('VINCULO_RECURSO_INVALIDO')
        Object.assign(updated,{specialty:command.specialty,modality:command.modality,roomId:command.roomId,professionalId:command.professionalId})
        if(old&&slots.some(s=>s.resource===old.id)&&old.specialty!==updated.specialty)fail('RESERVA_EXISTENTE_IMPEDE_ALTERACAO')
      }
      if(old)next[kind]=next[kind].map(x=>x.id===old.id?updated:x);else next[kind].push(updated)
      targetId=updated.id;after=structuredClone(updated)
    }else fail('ALTERACAO_RECURSO_INVALIDA')
  }
  validateBookings(next,slots)
  next.revision++;next.events.push({action,kind:kind??before?.kind,id:targetId,actor:context.actor,at:command.at,before,after})
  return next
}

export function operationalErrorMessage(error){
  const code=error?.message??String(error)
  const messages={
    RESERVA_EXISTENTE_IMPEDE_ALTERACAO:'Já existe uma reserva afetada por esta alteração. Remarque ou cancele o exame antes, se permitido.',
    FORA_HORARIO_FUNCIONAMENTO:'O horário escolhido está fora do expediente da sala, do recurso ou da equipe.',
    RECURSO_BLOQUEADO:'O horário coincide com um bloqueio ou manutenção cadastrada.',
    RECURSO_INATIVO:'A sala, o recurso ou a equipe está inativo.',
    RECURSO_SETOR_INVALIDO:'Selecione um recurso ativo e compatível com o setor.',
    EQUIPAMENTO_IMAGEM_INVALIDO:'Selecione um equipamento de imagem ativo e compatível.',
    CONFLITO_AGENDA_UNIDADE:'Horário indisponível: há conflito de paciente, equipamento, profissional ou capacidade da sala.',
    CONFLITO_AGENDA_PEDIDO:'O paciente já possui outro exame neste intervalo.',
    REVISAO_RECURSO_CONCORRENTE:'Os recursos foram alterados. Confirme novamente a reserva.',
    RECURSO_DUPLICADO:'Já existe um cadastro com este nome.',
    HORARIO_FUNCIONAMENTO_INVALIDO:'Informe pelo menos um dia e um intervalo válido de funcionamento.',
    BLOQUEIO_SOBREPOSTO:'Já existe bloqueio ativo para o mesmo destino neste intervalo.',
    VINCULO_RECURSO_INVALIDO:'Confira o setor, a modalidade e os vínculos de sala e equipe.'
  }
  return messages[code]??code
}
