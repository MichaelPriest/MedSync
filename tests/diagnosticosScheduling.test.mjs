import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequest,advanceRequestItem} from '../src/lib/diagnosticos/reception.js'
import {DEMO_PAYERS,DEMO_EXAMS,DEMO_MAPPINGS} from '../src/lib/diagnosticos/demo.js'
import {localSlotEvidence,resourcesForExam,universalAgendaOverview,filterAgendaRows} from '../src/lib/diagnosticos/scheduling.js'
const at='2026-12-21T12:00:00Z', ctx={tenantId:'t',unitIds:['u'],actor:'recepcao',roles:['RECEPCAO'],simulated:true,active:true,enabled:true}
const create=(examId,id='r',patientRef='p',payer=DEMO_PAYERS.PARTICULAR)=>createRequest({tenantId:'t',unitId:'u',patientRef,requesterRef:'q',id,serviceDate:'2026-12-21',at,items:[{id:'i',examId,payer}]},ctx,DEMO_EXAMS,DEMO_MAPPINGS)
const slot=localSlotEvidence('2026-12-21','09:00',30,'demo-lab-a')
const schedule=(r,e=slot,others=[])=>advanceRequestItem(r,{itemId:'i',next:'scheduled',at,expectedRevision:r.revision,evidence:e},ctx,others)
test('every diagnostic specialty resolves a registered resource with trusted room and professional',()=>{
 for(const exam of DEMO_EXAMS){
  const resource=resourcesForExam(exam)[0];assert.ok(resource)
  const r=schedule(create(exam.id),{...slot,resource:resource.id,room:'tampered',professional:'tampered'})
  const e=r.items[0].events[0].evidence
  assert.equal(e.room,resource.room);assert.equal(e.professional,resource.professional)
 }
 assert.throws(()=>schedule(create('card'),slot),/RECURSO_SETOR_INVALIDO/)
})
test('local São Paulo time, date boundary and duration validated',()=>{
 assert.equal(slot.startsAt,'2026-12-21T12:00:00.000Z');assert.equal(slot.endsAt,'2026-12-21T12:30:00.000Z')
 assert.throws(()=>localSlotEvidence('2026-02-30','09:00',30,'demo-lab-a'),/HORARIO/)
 assert.throws(()=>localSlotEvidence('2026-12-21','25:00',30,'demo-lab-a'),/INTERVALO/)
 assert.throws(()=>localSlotEvidence('2026-12-21','09:00',5,'demo-lab-a'),/INTERVALO/)
 assert.throws(()=>schedule(create('lab'),localSlotEvidence('2026-12-22','09:00',30,'demo-lab-a')),/DATA_AGENDA/)
 assert.throws(()=>schedule(create('lab'),localSlotEvidence('2026-12-21','23:50',30,'demo-lab-a')),/DATA_AGENDA/)
})
test('different patients cannot overlap same resource or shared professional; cross-sector patient overlap blocked',()=>{
 const first=schedule(create('lab'))
 assert.throws(()=>schedule(create('lab','r2','p2'),slot,[first]),/CONFLITO_AGENDA_UNIDADE/)
 assert.throws(()=>schedule(create('lab','r2','p2'),{...slot,resource:'demo-lab-b'},[first]),/CONFLITO_AGENDA_UNIDADE/)
 assert.throws(()=>schedule(create('card','r2','p'),{...slot,resource:'demo-card'},[first]),/CONFLITO_AGENDA_UNIDADE/)
 assert.doesNotThrow(()=>schedule(create('card','r2','p2'),{...slot,resource:'demo-card'},[first]))
 assert.doesNotThrow(()=>schedule(create('lab','r2','p2'),localSlotEvidence('2026-12-21','09:30',30,'demo-lab-b'),[first]))
 assert.throws(()=>schedule(create('lab','r2','p2'),slot,[{...first,unitId:'other'}]),/ESCOPO/)
})
test('agenda includes pending and booked exams, scopes requests and filters without mutation',()=>{
 const first=schedule(create('lab')),second=create('card','r2','p2',DEMO_PAYERS.SUS)
 const rows=universalAgendaOverview([second,first],ctx)
 assert.equal(rows.length,2);assert.equal(rows[0].requestId,first.id);assert.equal(filterAgendaRows(rows,{status:'pending'})[0].payer,'SUS')
 assert.equal(filterAgendaRows(rows,{status:'booked',professional:rows[0].professional}).length,1)
 assert.equal(filterAgendaRows(rows,{date:'2026-12-22'}).length,0)
 assert.throws(()=>universalAgendaOverview([first,first],ctx),/ESCOPO/)
 assert.throws(()=>universalAgendaOverview([first],{...ctx,unitIds:['x']}),/ESCOPO/)
 assert.throws(()=>universalAgendaOverview([first],{...ctx,roles:['TECNICO']}),/ACESSO/)
})
