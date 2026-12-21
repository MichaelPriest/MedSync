import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initializePatientRegistry,listPatients,registerDemoPatient,setDemoPatientActive} from '../src/lib/diagnosticos/patients.js'
import {createAttendance} from '../src/lib/diagnosticos/attendance.js'
import {DEMO_EXAMS,DEMO_MAPPINGS} from '../src/lib/diagnosticos/demo.js'
const scope={tenantId:'t',unitId:'u'},at='2026-12-21T12:00:00Z'
const ctx={tenantId:'t',unitIds:['u'],actor:'reception',roles:['RECEPCAO'],simulated:true,enabled:true,active:true}
const command={birth:'1990-01-01',sex:'Não informado',confirmed:true,at,expectedRevision:1}
test('patient registry generates synthetic identifiers and immutable revisioned history',()=>{
 const state=initializePatientRegistry(scope),updated=registerDemoPatient(state,command,ctx)
 assert.equal(state.records.length,3);assert.equal(updated.records.length,4);assert.equal(updated.revision,2)
 const p=updated.records.at(-1);assert.match(p.document,/^DOC-DEMO-/);assert.match(p.cns,/^CNS-DEMO-/);assert.equal(p.active,true);assert.equal(p.events[0].actor,ctx.actor)
 const view=listPatients(updated,ctx);view[3].name='modified';assert.notEqual(updated.records[3].name,view[3].name)
 const second=registerDemoPatient(updated,{...command,expectedRevision:2},ctx);assert.notEqual(second.records.at(-1).id,p.id)
})
test('registry rejects missing confirmation, unapproved birth, stale revisions, real context and cross-scope access',()=>{
 const state=initializePatientRegistry(scope)
 for(const bad of [{confirmed:false},{birth:'1991-01-01'},{sex:'other'},{expectedRevision:0},{at:'invalid'}])assert.throws(()=>registerDemoPatient(state,{...command,...bad},ctx))
 for(const bad of [{simulated:false},{tenantId:'other'},{unitIds:['other']},{unitIds:'u'},{roles:['TECNICO']},{enabled:false}])assert.throws(()=>listPatients(state,{...ctx,...bad}),/ACESSO/)
})
test('new patients usable for all three payers, inactive patients blocked without erasing history',()=>{
 let state=registerDemoPatient(initializePatientRegistry(scope),command,ctx)
 const p=state.records.at(-1),input={...scope,id:'r',patientRef:p.id,requesterRef:'demo-requester-1',serviceDate:'2026-12-21',origin:'Ambulatório',priority:'Rotina',identityConfirmed:true,at,items:[{id:'a',examId:'lab',payerType:'PARTICULAR',documents:'PENDENTE'},{id:'b',examId:'ris',payerType:'CONVENIO',documents:'PENDENTE'},{id:'c',examId:'card',payerType:'SUS',documents:'PENDENTE'}]}
 const create=registry=>createAttendance(input,ctx,DEMO_EXAMS,DEMO_MAPPINGS,registry)
 const r=create(state);assert.equal(r.attendance.patientRecord,p.record);assert.equal(r.items[1].reception.coverage.reference,p.card);assert.equal(r.items[2].reception.coverage.reference,p.cns)
 const change={patientId:p.id,active:false,confirmed:true,expectedRevision:2,at}
 assert.throws(()=>setDemoPatientActive(state,{...change,at:'2026-12-20T12:00:00Z'},ctx),/ORDEM/)
 state=setDemoPatientActive(state,change,ctx);assert.throws(()=>create(state),/paciente/);assert.equal(r.patientRef,p.id);assert.equal(state.records.at(-1).events.length,2)
 state=setDemoPatientActive(state,{...change,active:true,expectedRevision:3},ctx);assert.equal(create(state).patientRef,p.id)
 assert.throws(()=>create({...state,unitId:'other'}),/ACESSO/)
})
