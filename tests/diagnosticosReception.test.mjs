import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequest, quoteRequest, advanceRequestItem, recordLabAction } from '../src/lib/diagnosticos/reception.js'
import { DEMO_EXAMS, DEMO_MAPPINGS, DEMO_PAYERS } from '../src/lib/diagnosticos/demo.js'
const at = '2026-12-21T12:00:00Z'
const ctx = (role, actor = 'actor') => ({ tenantId:'t1', unitIds:['u1'], roles:[role], simulated:true, enabled:true, active:true, actor })
const input = { id:'p1', patientRef:'p-sim', requesterRef:'req-sim', tenantId:'t1', unitId:'u1', serviceDate:'2026-12-21', at,
  items:[{id:'i1',examId:'lab',payer:DEMO_PAYERS.SUS},{id:'i2',examId:'ris',payer:DEMO_PAYERS.CONVENIO},{id:'i3',examId:'endo',payer:DEMO_PAYERS.PARTICULAR}] }
const create = () => createRequest(input,ctx('RECEPCAO'),DEMO_EXAMS,DEMO_MAPPINGS)
const step = (r,id,next,role,extra={}) => advanceRequestItem(r,{itemId:id,next,expectedRevision:r.revision,at,...extra},ctx(role))
const slot = { resource:'demo-lab-a',startsAt:'2026-12-21T13:00:00Z',endsAt:'2026-12-21T14:00:00Z' }
test('three payers in one request: totals distinct and not receipts',()=>{
  const r=create(); const q=quoteRequest(r,ctx('FATURAMENTO'))
  assert.equal(r.items.length,3)
  for(const p of ['PARTICULAR','CONVENIO','SUS']) assert.deepEqual(q[p],{quantity:1,estimatedCents:1000})
  assert.equal(q.financialStatus,'ESTIMATIVA_NAO_RECEBIDA')
})
test('fails closed on missing entitlement, unit, tenant, actor, role',()=>{
  for(const changes of [{enabled:false},{active:false},{unitIds:[]},{tenantId:'t2'},{actor:''},{roles:['ADMIN_CONFIG']},{roles:['constructor']},{simulated:false}])
    assert.throws(()=>createRequest(input,{...ctx('RECEPCAO'),...changes},DEMO_EXAMS,DEMO_MAPPINGS),/ACESSO/)
  assert.throws(()=>quoteRequest(create(),ctx('RECEPCAO')),/ACESSO/)
})
test('invalid/duplicate items and missing mappings prevent creation',()=>{
  assert.throws(()=>createRequest({...input,items:[input.items[0],{...input.items[0],id:'i4'}]},ctx('RECEPCAO'),DEMO_EXAMS,DEMO_MAPPINGS),/DUPLICADO/)
  assert.throws(()=>createRequest(input,ctx('RECEPCAO'),DEMO_EXAMS,[]),/COBRANCA_AUSENTE/)
  assert.throws(()=>createRequest({...input,items:[{...input.items[0],examId:'no'}]},ctx('RECEPCAO'),DEMO_EXAMS,DEMO_MAPPINGS),/CATALOGO/)
})
test('billing snapshot cannot be changed through original catalog input',()=>{
  const catalog=structuredClone(DEMO_EXAMS), mappings=structuredClone(DEMO_MAPPINGS)
  const r=createRequest(input,ctx('RECEPCAO'),catalog,mappings)
  catalog[0].name='changed'; mappings.find(m=>m.examId==='endo'&&m.type==='PARTICULAR').priceCents=9
  assert.notEqual(r.items[0].exam.name,'changed')
  assert.equal(quoteRequest(r,ctx('FATURAMENTO')).PARTICULAR.estimatedCents,1000)
})
test('schedule requires valid interval and prevents same-patient overlap',()=>{
  let r=create()
  assert.throws(()=>step(r,'i1','scheduled','RECEPCAO',{evidence:{...slot,endsAt:slot.startsAt}}),/INTERVALO/)
  r=step(r,'i1','scheduled','RECEPCAO',{evidence:slot})
  assert.throws(()=>step(r,'i2','scheduled','RECEPCAO',{evidence:{...slot,resource:'r2'}}),/CONFLITO/)
  r=step(r,'i2','scheduled','RECEPCAO',{evidence:{...slot,resource:'demo-ct',startsAt:slot.endsAt,endsAt:'2026-12-21T15:00:00Z'}})
  assert.equal(r.items[1].status,'scheduled')
})
test('stale revision, role mixup and cross tenant denied',()=>{
  const r=create(); const cmd={itemId:'i1',expectedRevision:0,next:'scheduled',at,evidence:slot}
  assert.throws(()=>advanceRequestItem(r,cmd,ctx('RECEPCAO')),/REVISAO_CONCORRENTE/)
  assert.throws(()=>advanceRequestItem(r,{...cmd,expectedRevision:1},ctx('TECNICO')),/ACESSO/)
  assert.throws(()=>advanceRequestItem(r,{...cmd,expectedRevision:1},{...ctx('RECEPCAO'),unitIds:['u2']}),/ACESSO/)
})
test('item workflow independent; technical reviewer cannot be draft author',()=>{
  let r=step(create(),'i1','scheduled','RECEPCAO',{evidence:slot})
  const lab=(action,role,evidence,actor=role)=>{r=recordLabAction(r,{itemId:'i1',action,at,expectedRevision:r.revision,evidence},ctx(role,actor))}
  lab('collect','COLETA',{material:'Demo',container:'Demo',identityConfirmed:true})
  const sampleId=r.items[0].lab.specimens[0].id
  lab('dispatch','COLETA',{sampleId,transportRef:'t'})
  lab('receive_sample','TRIAGEM',{sampleId,identityConfirmed:true})
  lab('accept_sample','TRIAGEM',{sampleId,integrityConfirmed:true})
  r=step(r,'i1','received','TRIAGEM')
  lab('assign_bench','TECNICO',{sampleId,benchRef:'b'})
  lab('record_quality','QUALIDADE',{sampleId,controlRef:'q',passed:true})
  r=step(r,'i1','executed','TECNICO',{evidence:{executionRef:'ex1'}})
  r=step(r,'i1','drafted','TECNICO',{results:{resultado:2,metodo:'simulado'}})
  const cmd={itemId:'i1',next:'reviewed',expectedRevision:r.revision,at,evidence:{reviewRef:'rev',criticalPending:false}}
  assert.throws(()=>advanceRequestItem(r,cmd,ctx('REVISOR')),/OUTRO_ATOR/)
  r=advanceRequestItem(r,cmd,ctx('REVISOR','another'))
  assert.equal(r.items[0].status,'reviewed')
  assert.equal(r.items[1].status,'requested')
  assert.throws(()=>advanceRequestItem(r,{...cmd,next:'released',expectedRevision:r.revision},ctx('REVISOR','another')),/ACESSO/)
})
