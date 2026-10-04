import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
const read=(p)=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')
const page=read('src/pages/app/clinica/RelatoriosClinica.jsx')
const service=read('src/services/clinicaRelatoriosService.js')
const app=read('src/App.jsx')
test('Clínica tem página própria de relatórios',()=>{assert.match(app,/path="\/clinica\/relatorios"/);assert.match(page,/Relatórios da Clínica/);assert.match(page,/Exportar CSV/)})
test('relatório de conta dos lotes cruza Conciliação, Glosas e Recursos',()=>{assert.match(page,/Conta dos lotes/);assert.match(page,/valor_recurso_deferido/);assert.match(service,/conciliacoes/);assert.match(service,/glosas/);assert.match(service,/recursos/)})
test('relatórios não usam tabelas financeiras paralelas',()=>{assert.doesNotMatch(service,/clinica_financeiro_titulos|clinica_financeiro_movimentos/)})