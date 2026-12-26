import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initializeOperationalRegistry,updateOperationalRegistry,operationalResources,localBlockInterval,peakConcurrent} from '../src/lib/diagnosticos/resources.js'
import {createRequest,advanceRequestItem,manageRequestAppointment} from '../src/lib/diagnosticos/reception.js'
import {DEMO_PAYERS,DEMO_EXAMS,DEMO_MAPPINGS} from '../src/lib/diagnosticos/demo.js'
import {localSlotEvidence,resourcesForExam,universalAgendaOverview,filterAgendaRows} from '../src/lib/diagnosticos/scheduling.js'
const scope={tenantId:'t',unitId:'u'},at='2026-12-21T12:00:00Z'
const context=role=>({...scope,unitIds:['u'],actor:role,roles:[role],simulated:true,active:true,enabled:true})
const admin=context('ADMIN_CONFIG'),reception=context('RECEPCAO')
const fresh=()=>initializeOperationalRegistry(scope)
const update=(r,command,requests=[],ctx=admin)=>updateOperationalRegistry(r,{at,expectedRevision:r.revision,confirmed:true,...command},ctx,requests)
const edit=(r,kind,id,patch,requests=[])=>update(r,{action:'edit',kind,id,...r[kind].find(x=>x.id===id),...patch},requests)
const create=(id,patientRef='p',examId='lab')=>createRequest({...scope,id,patientRef,requesterRef:'q',at,serviceDate:'2026-12-21',items:[{id:'i',examId,payer:DEMO_PAYERS.SUS}]},reception,DEMO_EXAMS,DEMO_MAPPINGS)
const book=(r,id='demo-lab-a',time='09:00',date='2026-12-21',others=[],patient='p',duration=30)=>advanceRequestItem(create('r'+patient,patient),{itemId:'i',next:'scheduled',expectedRevision:1,at,appointmentDate:date,evidence:localSlotEvidence(date,time,duration,id),expectedResourceRevision:r.revision},reception,others,r)
const lab=r=>r.resources.find(x=>x.id==='demo-lab-a')
const hours={days:[1,2,3,4,5],start:'08:00',end:'17:00'}
test('scoped configuration creates synthetic room/team/resource with validated IDs and independent history',()=>{
 let r=fresh()
 const initial=r
 r=update(r,{action:'create',kind:'rooms',name:'Nova sala',active:true,hours,capacity:2})
 const room=r.rooms.at(-1)
 r=update(r,{action:'create',kind:'professionals',name:'Equipe A',active:true,hours})
 const prof=r.professionals.at(-1)
 r=update(r,{action:'create',kind:'resources',name:'Recurso novo',active:true,hours,specialty:'LIS',modality:null,roomId:room.id,professionalId:prof.id})
 const resource=r.resources.at(-1)
 assert.match(resource.name,/^DEMO · /);assert.equal(r.revision,4);assert.equal(initial.revision,1)
 assert.equal(r.events.length,3);assert.equal(r.events[2].actor,'ADMIN_CONFIG')
 assert.ok(resourcesForExam(DEMO_EXAMS.find(x=>x.id==='lab'),r).some(x=>x.id===resource.id))
 const booked=book(r,resource.id)
 assert.equal(booked.items[0].events[0].evidence.roomId,room.id)
 assert.equal(booked.items[0].events[0].evidence.professionalId,prof.id)
 assert.equal(universalAgendaOverview([booked],reception)[0].professionalId,prof.id)
 assert.equal(filterAgendaRows(universalAgendaOverview([booked],reception),{professional:prof.id}).length,1)
})
test('rejects invalid configuration, stale revision, missing confirmation, wrong unit/papel and duplicate name',()=>{
 const r=fresh(),command={action:'create',kind:'rooms',name:'Sala adicional',active:true,hours,capacity:2}
 assert.throws(()=>update(r,{...command,capacity:5}),/CAPACIDADE/)
 assert.throws(()=>update(r,{...command,hours:{...hours,start:'18:00'}}),/HORARIO/)
 assert.throws(()=>update(r,{...command,hours:{...hours,days:[1,1]}}),/HORARIO/)
 assert.throws(()=>update(r,{...command,expectedRevision:0}),/REVISAO/)
 assert.throws(()=>update(r,{...command,confirmed:false}),/INVALIDA/)
 assert.throws(()=>update(r,command,[],reception),/ACESSO/)
 assert.throws(()=>update(r,command,[],{...admin,unitIds:['other']}),/ACESSO/)
 assert.throws(()=>update(r,{...command,name:'DEMO · Sala adicional'},[],{...admin,roles:'ADMIN_CONFIG'}),/ACESSO/)
 const next=update(r,command)
 assert.throws(()=>update(next,command),/DUPLICADO/)
 assert.throws(()=>update(r,{...command,action:'create',kind:'resources',specialty:'RIS',modality:'CT',roomId:'unknown',professionalId:'unknown'}),/VINCULO/)
})
test('working hours intersect across room, equipment and personnel, and inactive resources are omitted',()=>{
 let r=fresh(),resource=lab(r)
 r=edit(r,'rooms',resource.roomId,{hours})
 r=edit(r,'professionals',resource.professionalId,{hours:{...hours,start:'09:00',end:'16:00'}})
 r=edit(r,'resources',resource.id,{hours:{...hours,start:'08:30',end:'15:00'}})
 assert.doesNotThrow(()=>book(r,resource.id,'09:00'))
 assert.throws(()=>book(r,resource.id,'08:45'),/FORA_HORARIO/)
 assert.throws(()=>book(r,resource.id,'14:45'),/FORA_HORARIO/)
 assert.throws(()=>book(r,resource.id,'09:00','2026-12-26'),/FORA_HORARIO/)
 r=edit(r,'professionals',resource.professionalId,{active:false})
 assert.equal(operationalResources(r).find(x=>x.id===resource.id).active,false)
 assert.throws(()=>book(r,resource.id),/RECURSO_SETOR/)
})
test('maintenance and multi-day blocks apply to target room/equipment/team; release preserves history',()=>{
 const r=fresh(),resource=lab(r)
 const interval=localBlockInterval('2026-12-21','08:00','2026-12-22','10:00')
 for(const [kind,id] of [['rooms',resource.roomId],['professionals',resource.professionalId],['resources',resource.id]]){
  const blocked=update(r,{action:'block',kind,id,reason:'MAINTENANCE',...interval})
  assert.throws(()=>book(blocked,resource.id),/RECURSO_BLOQUEADO/)
  assert.doesNotThrow(()=>book(blocked,resource.id,'10:00','2026-12-22'))
  assert.throws(()=>update(blocked,{action:'block',kind,id,reason:'ADMIN',...interval}),/BLOQUEIO_SOBREPOSTO/)
  const released=update(blocked,{action:'unblock',id:blocked.blocks[0].id})
  assert.equal(released.blocks[0].active,false);assert.equal(released.events.length,2)
  assert.doesNotThrow(()=>book(released,resource.id))
 }
 assert.throws(()=>localBlockInterval('2026-12-21','10:00','2026-12-21','09:00'),/INVALIDO/)
})
test('configuration cannot strand existing reservations; non-conflicting blocks and rename preserve booking snapshots',()=>{
 const r=fresh(),resource=lab(r),booked=book(r)
 assert.throws(()=>edit(r,'rooms',resource.roomId,{active:false},[booked]),/RESERVA_EXISTENTE/)
 assert.throws(()=>edit(r,'professionals',resource.professionalId,{hours:{...hours,start:'10:00'}},[booked]),/RESERVA_EXISTENTE/)
 assert.throws(()=>edit(r,'resources',resource.id,{roomId:r.rooms.find(x=>x.id!==resource.roomId).id},[booked]),/RESERVA_EXISTENTE/)
 const block={action:'block',kind:'rooms',id:resource.roomId,reason:'MAINTENANCE',...localBlockInterval('2026-12-21','09:00','2026-12-21','10:00')}
 assert.throws(()=>update(r,block,[booked]),/RESERVA_EXISTENTE/)
 const renamed=edit(r,'rooms',resource.roomId,{name:'Renomeada'},[booked])
 assert.notEqual(renamed.rooms.find(x=>x.id===resource.roomId).name,booked.items[0].events[0].evidence.room)
 assert.throws(()=>book(renamed,'demo-lab-a','09:00','2026-12-21',[booked],'p2'),/CONFLITO/)
 assert.doesNotThrow(()=>update(r,{...block,...localBlockInterval('2026-12-21','09:30','2026-12-21','10:00')},[booked]))
})
test('room capacity allows distinct concurrent resources and distinct teams, not duplicates or excess',()=>{
 let r=fresh(),labA=lab(r)
 r=edit(r,'rooms',labA.roomId,{capacity:2})
 r=update(r,{action:'create',kind:'professionals',name:'Equipe distinta',active:true,hours})
 const distinct=r.professionals.at(-1).id
 r=edit(r,'resources','demo-lab-b',{roomId:labA.roomId,professionalId:distinct})
 const a=book(r,'demo-lab-a','09:00','2026-12-21',[],'p1')
 const b=book(r,'demo-lab-b','09:00','2026-12-21',[a],'p2')
 assert.throws(()=>book(r,'demo-lab-a','09:00','2026-12-21',[a,b],'p3'),/CONFLITO/)
 assert.throws(()=>edit(r,'rooms',labA.roomId,{capacity:1},[a,b]),/RESERVA_EXISTENTE/)
 r=update(r,{action:'create',kind:'professionals',name:'Equipe 3',active:true,hours},[a,b])
 r=update(r,{action:'create',kind:'resources',name:'Recurso 3',active:true,hours,specialty:'LIS',modality:null,roomId:labA.roomId,professionalId:r.professionals.at(-1).id},[a,b])
 assert.throws(()=>book(r,r.resources.at(-1).id,'09:00','2026-12-21',[a,b],'p3'),/CONFLITO/)
 assert.doesNotThrow(()=>book(r,r.resources.at(-1).id,'09:30','2026-12-21',[a,b],'p3'))
 assert.equal(peakConcurrent([{startsAt:'2026-12-21T12:00:00Z',endsAt:'2026-12-21T12:30:00Z'},{startsAt:'2026-12-21T12:30:00Z',endsAt:'2026-12-21T13:00:00Z'}]),1)
})
test('custom registry scope and revision guard booking and reschedule; cancellation releases block restriction',()=>{
 const r=fresh(),request=create('r'),evidence=localSlotEvidence('2026-12-21','09:00',30,'demo-lab-a')
 const command={itemId:'i',next:'scheduled',expectedRevision:1,at,evidence,expectedResourceRevision:0}
 assert.throws(()=>advanceRequestItem(request,command,reception,[],r),/REVISAO_RECURSO/)
 assert.throws(()=>advanceRequestItem(request,{...command,expectedResourceRevision:1},reception,[],{...r,unitId:'other'}),/ESCOPO_RECURSO/)
 const booked=book(r)
 const moved={action:'reschedule',itemId:'i',expectedRevision:booked.revision,expectedResourceRevision:r.revision,confirmed:true,reason:'PATIENT_REQUEST',at,appointmentDate:'2026-12-21',evidence:localSlotEvidence('2026-12-21','10:00',30,'demo-lab-a')}
 assert.throws(()=>manageRequestAppointment(booked,{...moved,expectedResourceRevision:0},reception,[],r),/REVISAO_RECURSO/)
 const blocked=update(r,{action:'block',kind:'resources',id:'demo-lab-a',reason:'MAINTENANCE',...localBlockInterval('2026-12-21','10:00','2026-12-21','11:00')},[booked])
 assert.throws(()=>manageRequestAppointment(booked,{...moved,expectedResourceRevision:blocked.revision},reception,[],blocked),/RECURSO_BLOQUEADO/)
 const cancelled=manageRequestAppointment(booked,{...moved,action:'cancel'},reception,[],r)
 assert.doesNotThrow(()=>edit(r,'resources','demo-lab-a',{active:false},[cancelled]))
})
