import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const worker = readFileSync(new URL('../supabase/functions/tiss-sync-worker/index.ts', import.meta.url), 'utf8')

test('worker envia a competência pendente usando a variável do loop', () => {
  const paymentSection = worker.slice(worker.indexOf('async function syncPayments'), worker.indexOf('async function syncResources'))
  assert.match(paymentSection, /for \(const competence of \[\.\.\.competenceSet\]/)
  assert.match(paymentSection, /tipo_demonstrativo: paymentType, competencia: competence/)
  assert.doesNotMatch(paymentSection, /tipo_demonstrativo: paymentType, competencia \}/)
})

test('worker registra a mesma competência usada na requisição para auditoria', () => {
  const paymentSection = worker.slice(worker.indexOf('async function syncPayments'), worker.indexOf('async function syncResources'))
  assert.match(paymentSection, /requestedCompetencies\.push\(`\$\{code \|\| 'prestador'\}:\$\{competence\}`\)/)
  assert.match(paymentSection, /competencia_solicitada: competence/)
})
