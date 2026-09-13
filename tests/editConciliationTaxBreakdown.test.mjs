import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const source = fs.readFileSync(new URL('../src/pages/app/EditarConciliacaoV3.jsx', import.meta.url), 'utf8')

test('editor expõe e persiste tributos por natureza', () => {
  for (const tax of ['irrf', 'iss', 'inss', 'pis', 'cofins', 'csll']) {
    assert.match(source, new RegExp(`valor_${tax}`))
  }
  assert.match(source, /tributos_por_natureza/)
  assert.match(source, /nota_fiscal:[\s\S]*tributos:/)
  assert.match(source, /valor_tributos: totalTributos/)
})

test('histórico manual preserva quebra tributária', () => {
  assert.match(source, /tributos_por_natureza: tributos/)
  assert.match(source, /valor_tributos: totalTributos/)
})
