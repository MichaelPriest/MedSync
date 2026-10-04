import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read=(path)=>fs.readFileSync(new URL(`../${path}`,import.meta.url),'utf8')
const service=read('src/services/clinicaRelatoriosService.js')
const page=read('src/pages/app/clinica/RelatoriosClinica.jsx')
const app=read('src/App.jsx')
const sidebar=read('src/components/layout/AppSidebar.jsx')

test('relatórios usam tabelas oficiais e não criam base paralela',()=>{
  assert.match(service,/clinica_lotes_tiss/)
  assert.match(service,/conciliacoes/)
  assert.match(service,/clinica_agenda/)
  assert.match(service,/clinica_atendimentos/)
  assert.doesNotMatch(service,/insert\(|upsert\(|update\(/)
})

test('relatório de contas dos lotes mostra financeiro e guias',()=>{
  assert.match(page,/Contas dos lotes/)
  assert.match(page,/valor_apresentado/)
  assert.match(page,/valor_pago/)
  assert.match(page,/valor_glosa/)
  assert.match(page,/valor_recurso/)
  assert.match(page,/valor_tributos/)
  assert.match(page,/Guias da conta/)
})

test('Clínica possui rota e menu próprios de relatórios',()=>{
  assert.match(app,/path="\/clinica\/relatorios"/)
  assert.match(sidebar,/Relatórios da Clínica/)
  assert.match(sidebar,/\/clinica\/relatorios/)
})

test('relatórios exportam CSV por aba',()=>{
  assert.match(page,/Exportar CSV/)
  assert.match(page,/relatorio-clinica-/)
})
