import assert from 'node:assert/strict'
import fs from 'node:fs'

const pendencias = fs.readFileSync(new URL('../src/pages/app/CentralPendencias.jsx', import.meta.url), 'utf8')
const timeline = fs.readFileSync(new URL('../src/lib/operacao/timelineConciliacao.js', import.meta.url), 'utf8')

assert.match(pendencias, /SEM_PROTOCOLO/)
assert.match(pendencias, /PAGAMENTO_ATRASADO/)
assert.match(pendencias, /GLOSA_SEM_RECURSO/)
assert.match(pendencias, /NF_AUSENTE/)
assert.match(pendencias, /data_pagamento_realizada/)
assert.match(pendencias, /historico_pagamentos/)
assert.doesNotMatch(pendencias, /\.update\(/)
assert.doesNotMatch(pendencias, /\.insert\(/)
assert.doesNotMatch(pendencias, /\.upsert\(/)

assert.match(timeline, /montarTimelineConciliacao/)
assert.match(timeline, /demonstrativos_pagamento/)
assert.match(timeline, /historico_pagamentos/)
assert.match(timeline, /data_pagamento_realizada/)
assert.doesNotMatch(timeline, /data_pagamento[^_]/)

console.log('operacaoFinanceiraV2 tests passed')
