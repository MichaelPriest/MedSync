import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync(new URL('../src/pages/app/Conciliacao.jsx', import.meta.url), 'utf8')

test('página usa o modelo central de evidência financeira', () => {
  assert.match(page, /temEvidenciaPagamento/)
  assert.match(page, /valorPagoEvidenciado/)
  assert.doesNotMatch(page, /const recebido = valor_pago > 0/)
  assert.doesNotMatch(page, /valor_pago\s{1,}>\s{1,}0\s*\?\s*.*Pago/)
})

test('finalização administrativa não fabrica pagamento', () => {
  const finalizer = page.match(/const\s+handleFinalizar\s*=\s*async\s*\(\)\s*=>\s*\{([\s\S]*?)\n\s{2}\}\n\n\s{2}const\s+handleDelete/)?.[1] || ''
  assert.ok(finalizer.length > 0, 'handleFinalizar deve continuar identificável para a regressão')
  assert.doesNotMatch(finalizer, /data_pagamento_realizada\s*:/)
  assert.doesNotMatch(finalizer, /valor_pago\s*:/)
  assert.match(finalizer, /liberacao_status:\s*'liberada'/)
  assert.match(finalizer, /liberacao_decidida_em:\s*now/)
  assert.match(finalizer, /statusFinalConciliacao\(conciliacao\)/)
})

test('ações em lote não oferecem finalização financeira direta', () => {
  assert.doesNotMatch(page, /<option value="conciliada">/)
  assert.doesNotMatch(page, />Arquivar</)
  assert.match(page, /Cancelar administrativamente/)
})

test('erros Supabase críticos não são ignorados', () => {
  assert.match(page, /if \(error\) throw error/)
  assert.match(page, /if \(uResult\.error\) throw uResult\.error/)
  assert.match(page, /if \(cResult\.error\) throw cResult\.error/)
})
