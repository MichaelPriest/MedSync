import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { verifyPaymentReissues } from '../supabase/functions/_shared/tissPaymentReissue.ts'

const scope = x => [x.numero_lote, x.numero_protocolo, x.data_pagamento, x.tipo_pagamento_tiss, x.valor_liberado].join('|')
const movement = {
  numero_lote: '77', numero_protocolo: '123456789012', tipo_pagamento_tiss: '2',
  data_pagamento: '2026-03-02', valor_liberado: 180,
}
const old = { ...movement, numero_demonstrativo: '100', tiss_mensagem_id: 'a', origem: 'webservice_tiss' }
const current = { ...old, numero_demonstrativo: '200', tiss_mensagem_id: 'b', guias_movimento: ['1', '2'] }
const xml = (first = '1', second = '2', amount = 100) => ({ ...movement, guias: [
  { numero_guia_prestador: 'P' + first, numero_guia_operadora: first, valor_liberado: amount },
  { numero_guia_prestador: 'P' + second, numero_guia_operadora: second, valor_liberado: 180 - amount },
] })
const verify = (load, original = old, next = current, raw = xml()) =>
  verifyPaymentReissues([original], [next], [raw], scope, load)

test('reemissão com outro número recupera guias antigas, confere centavos e não duplica a auditoria', async () => {
  const reversed = xml()
  reversed.guias.reverse()
  const { previous, reissues } = await verifyPaymentReissues(
    [old, old], [current], [xml()], scope, async () => [reversed],
  )
  assert.deepEqual(previous.map(row => row.guias_movimento), [['1','2'],['1','2']])
  assert.equal(reissues.length, 1)
  assert.equal(reissues[0].mensagem_anterior, 'a')
  assert.equal(reissues[0].mensagem_mantida, 'b')
  assert.equal(old.guias_movimento, undefined)
})

test('pagamentos iguais com guias distintas continuam separados', async () => {
  const result = await verify(async () => [xml('3','4')])
  assert.deepEqual(result.previous[0].guias_movimento, ['3','4'])
  assert.equal(result.reissues.length, 0)
})

test('outras datas, tipos, lotes, protocolos ou valores não são reemissões do mesmo movimento', async () => {
  for (const change of [{ data_pagamento: '2026-03-03' }, { tipo_pagamento_tiss: '1' },
    { numero_lote: '78' }, { numero_protocolo: '999' }, { valor_liberado: 200 }]) {
    const result = await verify(async () => assert.fail(), old, { ...current, ...change })
    assert.equal(result.reissues.length, 0)
  }
})

test('sobreposição parcial, redistribuição de centavos ou XML ambíguo exigem revisão', async () => {
  for (const older of [[], [xml(), xml()], [xml('2','3')], [xml('1','2',99.99)], [xml('1','1')], [{...movement, guias: []}]]) {
    await assert.rejects(verify(async () => older), /Possível reemissão/)
  }
  await assert.rejects(verify(async () => { throw new Error('indisponível') }), /Possível reemissão/)
  await assert.rejects(verify(async () => [xml()], old, current, { ...movement, guias: [] }), /Possível reemissão/)
})

test('importador só grava recebimento efetivo em conciliações e guias e confere conflitos antes da primeira gravação', () => {
  const code = readFileSync(new URL('../supabase/functions/processar-tiss-retorno/index.ts', import.meta.url),'utf8')
  const payment = code.slice(code.indexOf('async function applyPaymentReturn'), code.indexOf('async function applyDemonstrativeSituation'))
  assert.ok(payment.indexOf('await verifyPaymentReissues(') > 0)
  assert.ok(payment.indexOf('await verifyPaymentReissues(') < payment.indexOf('.update('))
  assert.match(payment, /mergePaymentHistory\(previous\.slice\(0, boundary\), incoming\)/)
  assert.match(payment, /mergePaymentHistory\(previous\.slice\(boundary\), incoming\)/)
  const guides = code.slice(code.indexOf('async function applyPaymentGuides'), code.indexOf('const paymentGroupPayload'))
  for (const [section, table] of [[guides,'guias_tiss'], [payment,'conciliacoes']]) {
    const changes = section.split("from('" + table + "').update({")[1].split("}).eq('id'")[0]
    assert.doesNotMatch(changes, /\bdata_pagamento\s*:/)
    assert.match(changes, /data_pagamento_realizada\s*:/)
  }
  assert.match(payment, /eq\('updated_at', conciliation\.updated_at\)/)
})
