import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync(new URL('../src/pages/app/ConciliacaoBancaria.jsx', import.meta.url), 'utf8')
const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const sidebar = fs.readFileSync(new URL('../src/components/layout/AppSidebar.jsx', import.meta.url), 'utf8')
const details = fs.readFileSync(new URL('../src/pages/app/DetalhesConciliacao.jsx', import.meta.url), 'utf8')

assert.match(page, /Conciliação Bancária/)
assert.match(page, /nenhum pagamento é alterado/i)
assert.match(page, /sugerirVinculosBancarios/)
assert.match(page, /parseCsvBancario/)
assert.doesNotMatch(page, /\.update\(/)
assert.doesNotMatch(page, /\.insert\(/)
assert.doesNotMatch(page, /\.upsert\(/)

assert.match(app, /\/conciliacao\/bancaria/)
assert.match(app, /\/conciliacao\/pendencias/)
assert.match(sidebar, /Central de Pendências/)
assert.match(sidebar, /Conciliação Bancária/)
assert.match(details, /TimelineConciliacao/)

console.log('conciliacaoBancariaPage tests passed')
