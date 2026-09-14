import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync(new URL('../src/pages/app/Conciliacao.jsx', import.meta.url), 'utf8')

assert.match(page, /const temEvidenciaPagamento =/)
assert.match(page, /metadata\?\.historico_pagamentos\?\.length/)
assert.match(page, /metadata\?\.demonstrativos_pagamento\?\.length/)
assert.doesNotMatch(page, /const recebido = valor_pago > 0/)
assert.doesNotMatch(page, /data_pagamento_realizada:\s*dataHoje/)
assert.match(page, /update\(\{ status: 'conciliada' \}\)/)
assert.match(page, /if \(error\) throw error/)

console.log('conciliacaoPageSafety tests passed')
