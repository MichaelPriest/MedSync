import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateTemplate, validateResults, resolveBilling, newOrder, advanceOrder } from '../src/lib/diagnosticos/domain.js'
import { DEMO_EXAMS, DEMO_PAYERS, DEMO_MAPPINGS } from '../src/lib/diagnosticos/demo.js'
const serviceDate = '2026-12-21'
const create = (exam = DEMO_EXAMS[0], payer = DEMO_PAYERS.SUS) => newOrder({ id: 'demo-order', patientRef: 'demo-patient', tenantId: 'demo-tenant', unitId: 'demo-unit', exam, payer, serviceDate, mappings: DEMO_MAPPINGS })
const step = (order, next, extra = {}) => advanceOrder(order, { next, actor: 'demo-actor', at: '2026-12-21T12:00:00Z', tenantId: 'demo-tenant', unitId: 'demo-unit', ...extra })
test('seven specialties support all three payers with snapshot', () => {
  for (const exam of DEMO_EXAMS) for (const payer of Object.values(DEMO_PAYERS)) {
    const order = create(exam, payer)
    assert.equal(order.billing.type, payer.type)
    assert.equal(order.simulated, true)
    assert.notEqual(order.exam, exam)
  }
})
test('no fallback or ambiguity in billing', () => {
  const payer = DEMO_PAYERS.SUS
  assert.throws(() => resolveBilling('lab', payer, serviceDate, []), /AUSENTE/)
  const mappings = DEMO_MAPPINGS.filter(m => m.examId === 'lab' && m.type === 'SUS')
  assert.throws(() => resolveBilling('lab', payer, serviceDate, [...mappings,...mappings]), /AMBIGUA/)
  assert.throws(() => resolveBilling('lab', payer, serviceDate, [{...mappings[0],instrument:null}]), /INSTRUMENTO/)
  assert.throws(() => resolveBilling('lab', payer, '2026-02-30', mappings), /INVALIDA/)
})
test('contract and validity are mandatory', () => {
  assert.throws(() => resolveBilling('lab', {...DEMO_PAYERS.CONVENIO, contractId:'other'}, serviceDate, DEMO_MAPPINGS), /CONTRATO/)
  assert.throws(() => resolveBilling('lab', DEMO_PAYERS.CONVENIO, '2025-12-31', DEMO_MAPPINGS), /AUSENTE/)
})
test('template validates duplicated and reserved keys', () => {
  const t = DEMO_EXAMS[0].template
  assert.throws(() => validateTemplate({...t, fields:[t.fields[0],t.fields[0]]}), /CAMPO/)
  assert.throws(() => validateTemplate({...t, fields:[{...t.fields[0],id:'constructor'}]}), /CAMPO/)
})
test('result values reject unknown fields, empty and nonfinite numbers', () => {
  const t = DEMO_EXAMS[0].template
  assert.deepEqual(validateResults(t, { resultado:0, metodo:'simulado' }), [])
  assert.equal(validateResults(t, { resultado:Infinity, metodo:' ', extra:1 }).length, 3)
  assert.equal(validateResults(t, { resultado:'12', metodo:'ok' }).length, 1)
})
test('sample workflow enforces scope, schedule, quality and review; no release', () => {
  let o = create()
  assert.throws(() => step(o,'executed'), /TRANSICAO/)
  assert.throws(() => step(o,'scheduled',{tenantId:'other'}), /ESCOPO/)
  assert.throws(() => step(o,'scheduled'), /AGENDA/)
  o = step(o,'scheduled',{evidence:{resource:'demo',startsAt:'2026-12-21T12:00:00Z'}})
  assert.throws(() => step(o,'received',{evidence:{sampleId:'demo',accepted:false}}), /AMOSTRA/)
  o = step(o,'received',{evidence:{sampleId:'demo',accepted:true}})
  assert.throws(() => step(o,'executed',{evidence:{qualityPassed:false,executionRef:'demo'}}), /QUALIDADE/)
  o = step(o,'executed',{evidence:{qualityPassed:true,executionRef:'demo'}})
  assert.throws(() => step(o,'drafted',{results:{resultado:1}}), /INCOMPLETO/)
  o = step(o,'drafted',{results:{resultado:1,metodo:'abc'}})
  assert.throws(() => step(o,'reviewed',{evidence:{reviewRef:'demo',criticalPending:true}}), /REVISAO/)
  o = step(o,'reviewed',{evidence:{reviewRef:'demo',criticalPending:false}})
  assert.equal(o.events.length,5)
  assert.throws(() => step(o,'released'), /TRANSICAO/)
})
test('study and procedure do not require a specimen', () => {
  for (const exam of DEMO_EXAMS.filter(x=>x.workflow!=='sample')) {
    const o = step(create(exam),'scheduled',{evidence:{resource:'demo',startsAt:'2026-12-21T12:00:00Z'}})
    assert.equal(step(o,'received').status,'received')
  }
})
