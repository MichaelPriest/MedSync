import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const source = fs.readFileSync(new URL('../src/pages/app/EditarConciliacaoV3.jsx', import.meta.url), 'utf8')

test('editor separa tributos da operadora e da nota fiscal', () => {
  assert.match(source, /Operadora · Demonstrativo TISS/)
  assert.match(source, /Nota Fiscal/)
  for (const tax of ['irrf', 'iss', 'inss', 'pis', 'cofins', 'csll']) {
    assert.match(source, new RegExp(`op_${tax}`))
    assert.match(source, new RegExp(`nf_${tax}`))
  }
})

test('tributos da operadora alimentam colunas financeiras e metadata próprio', () => {
  assert.match(source, /tributos_operadora/)
  assert.match(source, /valor_tributos: totalOperadora/)
  assert.match(source, /valor_irrf: opTaxes\.irrf/)
  assert.match(source, /tributos_operadora: opTaxes/)
})

test('tributos da nota fiscal ficam apenas no metadata da NF', () => {
  assert.match(source, /nota_fiscal:[\s\S]*tributos:/)
  assert.match(source, /total: totalNF/)
  assert.match(source, /não alteram o total de tributos da operadora/)
})
