import test from 'node:test'
import assert from 'node:assert/strict'
import { allocatePaymentFinance, consolidatePaymentTaxes } from '../supabase/functions/_shared/tissPaymentFinance.mjs'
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
