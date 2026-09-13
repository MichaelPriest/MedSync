import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const lib = fs.readFileSync('src/lib/operacao/dashboardExecutivo.js', 'utf8')
const page = fs.readFileSync('src/pages/app/DashboardExecutivo.jsx', 'utf8')

test('dashboard executivo exige evidência real para pagamento', () => {
  assert.match(lib, /data_pagamento_realizada/)
  assert.match(lib, /historico_pagamentos/)
  assert.match(lib, /const pago = temPagamentoExecutivo\(row\) \? n\(row\.valor_pago\) : 0/)
})

test('data_pagamento é apenas previsão vencida, não evidência', () => {
  assert.match(lib, /!temPagamentoExecutivo\(row\) && row\.data_pagamento/)
  assert.doesNotMatch(lib, /data_pagamento\s*\|\|\s*row\.data_pagamento_realizada/)
})

test('dashboard executivo é somente leitura', () => {
  assert.doesNotMatch(page, /\.insert\s*\(/)
  assert.doesNotMatch(page, /\.update\s*\(/)
  assert.doesNotMatch(page, /\.upsert\s*\(/)
  assert.match(page, /somente leitura/i)
})
