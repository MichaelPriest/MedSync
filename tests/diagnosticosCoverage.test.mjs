import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createAttendance} from '../src/lib/diagnosticos/attendance.js'
import {coverageActions, coverageStatus, coverageOverview, coverageTotals, updateRequestCoverage} from '../src/lib/diagnosticos/coverage.js'
import {advanceRequestItem,recordLabAction,recordImagingAction,manageRequestAppointment,confirmAttendanceDocuments} from '../src/lib/diagnosticos/reception.js'
import {DEMO_EXAMS,DEMO_MAPPINGS} from '../src/lib/diagnosticos/demo.js'
const at='2026-12-21T12:00:00Z',validity={validFrom:'2026-12-21',validUntil:'2027-01-20'}
const ctx=(role='RECEPCAO')=>({tenantId:'t',unitIds:['u'],actor:role,roles:[role],simulated:true,active:true,enabled:true})
const create=(instrument='BPA-I',docs='CONFERIDO_DEMO')=>createAttendance({id:'att',tenantId:'t',unitId:'u',patientRef:'demo-patient-001',requesterRef:'demo-requester-1',serviceDate:'2026-12-21',origin:'Ambulatório',priority:'Rotina',identityConfirmed:true,at,items:[{id:'p',examId:'card',payerType:'PARTICULAR',documents:docs},{id:'c',examId:'ris',payerType:'CONVENIO',documents:docs},{id:'s',examId:'lab',payerType:'SUS',documents:docs}]},ctx(),DEMO_EXAMS,DEMO_MAPPINGS.map(m=>m.type==='SUS'?{...m,instrument}:m))
const item=(r,id)=>r.items.find(i=>i.id===id)
const command=(r,id,action,extra={})=>({itemId:id,action,expectedRevision:r.revision,at,confirmed:true,...extra})
const apply=(r,id,action,role,extra={})=>updateRequestCoverage(r,command(r,id,action,extra),ctx(role))
const issue=r=>apply(r,'p','issue_quote','FATURAMENTO',{...validity,discountPercent:10})
const accept=r=>apply(r,'p','decide_quote','RECEPCAO',{outcome:'approved'})
const schedule=(r,id,resource)=>advanceRequestItem(r,{itemId:id,next:'scheduled',at,expectedRevision:r.revision,evidence:{resource,startsAt:'2026-12-21T12:00:00Z',endsAt:'2026-12-21T12:30:00Z'}},ctx())
test('particular quote snapshots gross, discount and net; independent payer and immutable audit',()=>{
  const original=create(),quoted=issue(original),accepted=accept(quoted),p=item(accepted,'p')
  assert.equal(coverageStatus(item(original,'p')),'pending')
  assert.equal(coverageStatus(item(accepted,'c')),'pending')
  assert.equal(coverageStatus(p),'approved')
  assert.deepEqual([p.funding.quote.grossCents,p.funding.quote.discountCents,p.funding.quote.netCents],[1000,100,900])
  assert.match(p.funding.quote.reference,/^DEMO-ORC-/)
  assert.equal(p.funding.events[0].before.quote,null)
  assert.equal(p.funding.events[1].role,'RECEPCAO')
  assert.equal(p.funding.events.every(e=>e.simulated),true)
  const reopened=apply(accepted,'p','reopen','FATURAMENTO',{reason:'CORRECTION'})
  assert.equal(item(reopened,'p').funding.quote,null)
  assert.equal(item(reopened,'p').funding.events[2].before.quote.netCents,900)
  assert.equal(coverageStatus(item(accepted,'p')),'approved')
})
test('coverage requires actor, scope, correct role, revision, valid date and explicit confirmation',()=>{
  const r=create(),good=command(r,'p','issue_quote',{...validity,discountPercent:0})
  for(const c of [{...ctx('FATURAMENTO'),tenantId:'other'},{...ctx('FATURAMENTO'),unitIds:[]},{...ctx('FATURAMENTO'),simulated:false},ctx('RECEPCAO')])assert.throws(()=>updateRequestCoverage(r,good,c),/ACESSO/)
  for(const patch of [{validUntil:'2026-12-20'},{validUntil:'2027-06-01'},{validFrom:'2026-02-30'},{discountPercent:99},{confirmed:false},{at:'2026-12-20T12:00:00Z'},{expectedRevision:0}])assert.throws(()=>updateRequestCoverage(r,{...good,...patch},ctx('FATURAMENTO')))
  assert.throws(()=>accept(r),/TRANSICAO/)
  assert.throws(()=>apply(issue(r),'p','decide_quote','RECEPCAO',{outcome:'denied'}),/MOTIVO/)
})
test('convênio eligibility, SP/SADT submission and simulated returned decision are sequential',()=>{
  let r=create()
  assert.throws(()=>apply(r,'c','submit','AUTORIZACAO'),/TRANSICAO/)
  r=apply(r,'c','eligibility','AUTORIZACAO',{outcome:'denied',reason:'NOT_COVERED'})
  assert.equal(coverageStatus(item(r,'c')),'denied')
  r=apply(r,'c','reopen','AUTORIZACAO',{reason:'CORRECTION'})
  r=apply(r,'c','eligibility','AUTORIZACAO',{outcome:'approved'})
  r=apply(r,'c','submit','AUTORIZACAO')
  assert.match(item(r,'c').funding.protocol.reference,/^DEMO-SP-SADT-/)
  r=apply(r,'c','decide','AUTORIZACAO',{outcome:'approved',...validity})
  assert.match(item(r,'c').funding.decision.reference,/^DEMO-AUT-/)
  assert.equal(coverageStatus(item(r,'c')),'approved')
})
test('SUS BPA-C and BPA-I record-only avoid simulated authorization; APAC and regulated BPA-I follow decision',()=>{
  for(const [instrument,mode,expected] of [['BPA-C','regulation','record_only'],['BPA-I','record_only','record_only'],['BPA-I','regulation','regulation'],['APAC','record_only','regulation']]){
    let r=apply(create(instrument),'s','assess_sus','REGULACAO',{mode})
    assert.equal(item(r,'s').funding.mode,expected)
    if(expected==='record_only'){
      assert.throws(()=>apply(r,'s','submit','REGULACAO'),/TRANSICAO/)
      r=apply(r,'s','confirm_record','REGULACAO',{...validity,outcome:'approved'})
      assert.equal(item(r,'s').funding.protocol,null)
      assert.match(item(r,'s').funding.decision.reference,/^DEMO-REGISTRO-/)
    }else{
      assert.throws(()=>apply(r,'s','confirm_record','REGULACAO',{...validity,outcome:'approved'}),/TRANSICAO/)
      r=apply(r,'s','submit','REGULACAO')
      assert.match(item(r,'s').funding.protocol.reference,instrument==='APAC'?/^DEMO-APAC-/:/^DEMO-REG-/)
      r=apply(r,'s','decide','REGULACAO',{...validity,outcome:'approved'})
    }
    assert.equal(coverageStatus(item(r,'s')),'approved')
  }
})
test('triage, specimen collection and study preparation enforce administrative coverage',()=>{
  let r=schedule(create(),'p','demo-card')
  assert.throws(()=>advanceRequestItem(r,{itemId:'p',next:'received',at,expectedRevision:r.revision},ctx('TRIAGEM')),/COBERTURA_PENDENTE/)
  r=accept(issue(r))
  r=advanceRequestItem(r,{itemId:'p',next:'received',at,expectedRevision:r.revision},ctx('TRIAGEM'))
  assert.equal(item(r,'p').status,'received')
  assert.deepEqual(coverageActions(item(r,'p')),[])
  assert.throws(()=>apply(r,'p','reopen','FATURAMENTO',{reason:'CORRECTION'}),/TRANSICAO/)
  for(const [id,resource,fn,action,role] of [['s','demo-lab-a',recordLabAction,'collect','COLETA'],['c','demo-ct',recordImagingAction,'prepare_study','TRIAGEM']]){
    const pending=schedule(create(),id,resource)
    assert.throws(()=>fn(pending,command(pending,id,action),ctx(role)),/COBERTURA_PENDENTE/)
    const missing=schedule(create('BPA-I','PENDENTE'),id,resource)
    assert.throws(()=>fn(missing,command(missing,id,action),ctx(role)),/DOCUMENTOS_PENDENTES/)
  }
})
test('remarcação outside validity blocks triage until new coverage and document check; cancellation excludes quote',()=>{
  let r=schedule(accept(issue(create())),'p','demo-card')
  r=manageRequestAppointment(r,command(r,'p','reschedule',{reason:'PATIENT_REQUEST',appointmentDate:'2027-02-08',evidence:{resource:'demo-card',startsAt:'2027-02-08T12:00:00Z',endsAt:'2027-02-08T12:30:00Z'}}),ctx())
  assert.equal(coverageStatus(item(r,'p')),'out_of_validity')
  assert.equal(item(r,'p').reception.documents,'PENDENTE')
  assert.equal(coverageTotals(coverageOverview([r],ctx())).acceptedNetCents,0)
  r=confirmAttendanceDocuments(r,command(r,'p','confirm_documents'),ctx())
  assert.throws(()=>advanceRequestItem(r,{itemId:'p',next:'received',at,expectedRevision:r.revision},ctx('TRIAGEM')),/COBERTURA_PENDENTE/)
  r=apply(r,'p','reopen','FATURAMENTO',{reason:'CORRECTION'})
  r=accept(apply(r,'p','issue_quote','FATURAMENTO',{validFrom:'2027-02-01',validUntil:'2027-03-01',discountPercent:0}))
  assert.equal(coverageStatus(item(r,'p')),'approved')
  r=manageRequestAppointment(r,command(r,'p','cancel',{reason:'PATIENT_REQUEST'}),ctx())
  const totals=coverageTotals(coverageOverview([r],ctx()))
  assert.equal(totals.acceptedNetCents,0)
  assert.equal(totals.cancelled,1)
})
test('overview scopes rows and derives quote totals without mutating requests',()=>{
  const r=accept(issue(create()))
  assert.throws(()=>coverageOverview([r,r],ctx()),/ESCOPO/)
  assert.throws(()=>coverageOverview([r],{...ctx(),tenantId:'other'}),/ESCOPO/)
  assert.throws(()=>coverageOverview([r],ctx('TECNICO')),/ACESSO/)
  const rows=coverageOverview([r],ctx('FATURAMENTO'))
  assert.deepEqual(coverageTotals(rows),{pending:2,approved:1,denied:0,cancelled:0,quotedGrossCents:1000,acceptedNetCents:900,acceptedDiscountCents:100})
})
