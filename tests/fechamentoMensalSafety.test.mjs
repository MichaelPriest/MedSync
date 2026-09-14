import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const lib = fs.readFileSync('src/lib/operacao/fechamentoMensal.js', 'utf8')
const page = fs.readFileSync('src/pages/app/FechamentoMensal.jsx', 'utf8')

test('fechamento mensal não considera previsão como pagamento efetivo', () => {
  assert.match(lib, /data_pagamento_realizada/)
  assert.match(lib, /historico_pagamentos/)
  assert.doesNotMatch(lib, /row\?\.data_pagamento\s*\|\|/)
})

test('painel de fechamento é somente leitura', () => {
  assert.doesNotMatch(page, /\.insert\s*\(/)
  assert.doesNotMatch(page, /\.update\s*\(/)
  assert.doesNotMatch(page, /\.upsert\s*\(/)
  assert.match(page, /Previsão de pagamento não é tratada como recebimento realizado/)
})
