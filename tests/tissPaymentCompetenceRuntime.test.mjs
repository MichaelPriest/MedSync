import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const worker = readFileSync(new URL('../supabase/functions/tiss-sync-worker/index.ts', import.meta.url), 'utf8')

test('worker envia alvo pendente por data de pagamento ou competência usando o período do loop', () => {
  const paymentSection = worker.slice(worker.indexOf('async function syncPayments'), worker.indexOf('async function syncResources'))
  assert.match(paymentSection, /for \(const period of \[\.\.\.competenceSet\]\.sort\(\)\.slice\(-8\)\)/)
  assert.match(paymentSection, /const paymentDate = period\.startsWith\('D:'\) \? period\.slice\(2\) : ''/)
  assert.match(paymentSection, /const competence = period\.startsWith\('C:'\) \? period\.slice\(2\) : ''/)
  assert.match(paymentSection, /\.\.\.\(paymentDate \? \{ data_pagamento: paymentDate \} : \{ competencia: competence \}\)/)
})

test('worker registra para auditoria o mesmo alvo enviado na requisição', () => {
  const paymentSection = worker.slice(worker.indexOf('async function syncPayments'), worker.indexOf('async function syncResources'))
  assert.match(paymentSection, /requestedCompetencies\.push\(/)
  assert.match(paymentSection, /paymentDate \? `data:\$\{paymentDate\}` : `competencia:\$\{competence\}`/)
  assert.match(paymentSection, /\.\.\.\(paymentDate \? \{ data_pagamento_solicitada: paymentDate \} : \{ competencia_solicitada: competence \}\)/)
})
