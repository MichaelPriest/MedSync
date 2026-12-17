import test from 'node:test'
import assert from 'node:assert/strict'
import { allocatePaymentFinance, consolidatePaymentTaxes, consolidateProductionEvidence } from '../supabase/functions/_shared/tissPaymentFinance.mjs'
const detail = (tipo, valor, data='2026-09-24')=>({tipo_debito_credito:tipo,indicador:'1',valor,data})
const motion = (valor_liberado,data_pagamento='2026-09-24')=>({valor_liberado,data_pagamento})
test('SulAmerica dois XMLs: impostos reconhecidos e consolidados sem perda',()=>{
  const a=allocatePaymentFinance([motion(65800)],[detail('01',987),detail('04',427.70),detail('05',1974),detail('06',658)]).movements[0]
  const b=allocatePaymentFinance([motion(11600)],[detail('01',174),detail('04',75.40),detail('05',348),detail('06',116)]).movements[0]
  assert.equal(a.valor_liquido,61753.30)
  assert.equal(b.valor_liquido,10886.60)
  const first=consolidatePaymentTaxes({},[],[a],[a])
  const second=consolidatePaymentTaxes(first,[a],[a,b],[b])
  assert.deepEqual(second,{valor_tributos:4760.10,valor_irrf:1161,valor_pis:503.10,valor_cofins:2322,valor_csll:774})
  assert.deepEqual(consolidatePaymentTaxes(second,[a,b],[a,b],[]),second)
})
test('rateio centavo a centavo respeita data e não transfere retenções para lote integralmente glosado',()=>{
  const result=allocatePaymentFinance([motion(0),motion(100),motion(200),motion(500,'2026-09-25')],[detail('01',10.01),detail('06',4,'2026-09-25')])
  assert.equal(result.movements[0].valor_tributos,undefined)
  assert.equal(result.movements[1].valor_irrf,3.34)
  assert.equal(result.movements[2].valor_irrf,6.67)
  assert.equal(result.movements[3].valor_csll,4)
  assert.equal(result.unallocated.length,0)
})
test('não inventa imposto ou elimina retenção anterior sem evidência',()=>{
  assert.deepEqual(consolidatePaymentTaxes({valor_tributos:100},[],[motion(100)],[motion(100)]),{})
  const a=allocatePaymentFinance([motion(100)],[detail('01',10)]).movements[0]
  assert.equal(consolidatePaymentTaxes({valor_tributos:100},[],[a],[a]).valor_tributos,110)
  assert.equal(consolidatePaymentTaxes({valor_tributos:10},[motion(100)],[a],[]).valor_tributos,10)
})
test('retenção ambígua sem valor positivo ou sem data correspondente exige revisão',()=>{
  assert.equal(allocatePaymentFinance([motion(0),motion(0)],[detail('01',10)]).unallocated.length,1)
  assert.equal(allocatePaymentFinance([motion(100)],[detail('01',10,'2026-09-25')]).unallocated.length,1)
})

const rowAugust = { protocolo:'6300000011', valor_cobrado:73500, valor_pago:70700, valor_pago_sem_recurso:700700, valor_glosa:2800 }
const manual = { origem:'ajuste_manual', numero_protocolo:'6300000011', data_pagamento:'2026-08-24', valor_pago:70700 }
const legacy = { data_pagamento:'2026-08-24', valor_informado:9800, valor_glosa:2700, valor_tributos:436.65 }
const augustDoc = (n,gross,glosa,count,start=0) => ({ origem:'webservice_tiss', tipo_pagamento_tiss:'1', numero_protocolo:'6300000011', data_pagamento:'2026-08-24', numero_demonstrativo:n, valor_pago:gross, valor_liberado:gross, valor_informado:gross+glosa, valor_glosa:glosa, total_guias:count, guias_movimento:Array.from({length:count},(_,i)=>String(i+start)) })
const augustA=augustDoc('262231515603',63600,100,26,1)
const augustB=augustDoc('262231515609',7100,2700,5,27)
test('SulAmérica agosto: pagamento manual não é somado novamente ao primeiro XML',()=>{
 const result=consolidateProductionEvidence(rowAugust,[manual,legacy],[manual,legacy,augustB],[augustB])
 assert.equal(result.paid,70700)
 assert.equal(result.productionPaid,70700)
 assert.equal(result.complete,false)
 assert.equal(result.requiresReview,true)
})
test('SulAmérica agosto: dois XMLs distintos fecham o faturamento e substituem agregado duplicado',()=>{
 const result=consolidateProductionEvidence({...rowAugust,valor_pago:141400,valor_pago_sem_recurso:771400},[manual,legacy,augustB],[manual,legacy,augustB,augustA],[augustA])
 assert.equal(result.complete,true)
 assert.equal(result.paid,70700)
 assert.equal(result.productionPaid,70700)
 assert.equal(result.glosa,2800)
 assert.equal(result.authoritative.length,2)
 assert.equal(result.legacy.length,2)
 const reimport=consolidateProductionEvidence(rowAugust,[augustA,augustB],[augustA,augustB],[augustB])
 assert.equal(reimport.paid,70700)
})
test('não substitui recursos ou guias sobrepostas',()=>{
 assert.equal(consolidateProductionEvidence({...rowAugust,valor_recurso:100},[manual],[manual,augustA,augustB],[augustA]),null)
 const overlap={...augustB,guias_movimento:['1','27','28','29','30']}
 assert.equal(consolidateProductionEvidence(rowAugust,[manual],[manual,augustA,overlap],[augustA]),null)
 assert.equal(consolidateProductionEvidence({...rowAugust,valor_pago:0},[],[augustB],[augustB]),null)
})
