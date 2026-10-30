import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { montarFechamentoMensal, temPagamentoEfetivo } from '../src/lib/operacao/fechamentoMensal.js'

test('agrupa por data_competencia do Supabase e não pela data de criação', () => {
  const rows = montarFechamentoMensal([
    {id:'l1',data_competencia:'2026-09-01',created_at:'2026-10-20T12:00:00Z',valor_cobrado:1000,valor_glosa:200,valor_pago:500,data_pagamento_realizada:'2026-10-25'},
    {id:'l2',data_competencia:'2026-09-20',valor_cobrado:300,valor_glosa:0,valor_pago:0},
    {id:'l3',data_competencia:'2026-10-01',valor_cobrado:500,valor_glosa:0,valor_pago:400,data_pagamento:'2026-11-20'},
  ])
  assert.deepEqual(rows.map(row=>row.competencia), ['2026-10','2026-09'])
  assert.equal(rows[1].conciliacoes,2)
  assert.equal(rows[1].valor_apresentado,1300)
  assert.equal(rows[1].valor_glosa,200)
  assert.equal(rows[1].valor_pago_documentado,500)
  assert.equal(rows[0].valor_pago_documentado,0)
  assert.equal(rows[0].pendentes_pagamento,1)
})

test('mantém pagamento somente se evidenciado e usa histórico sem duplicar valor_pago', () => {
  const rows = montarFechamentoMensal([
    {id:'l1',data_competencia:'2026-09-01',valor_cobrado:1000,valor_glosa:0,valor_pago:350,
     historico_pagamentos:[{id:'h1',valor_pago:200,data_pagamento:'2026-10-01'},{id:'h2',valor_pago:150,data_pagamento:'2026-10-15'}]},
    {id:'l2',data_competencia:'2026-09-01',valor_cobrado:100,valor_pago:30,data_pagamento:'2026-10-20'},
  ])
  assert.equal(rows.length,1)
  assert.equal(rows[0].valor_pago_documentado,350)
  assert.equal(rows[0].pagamentos_confirmados,1)
  assert.equal(rows[0].pendentes_pagamento,1)
  assert.equal(temPagamentoEfetivo({valor_pago:900,data_pagamento:'2026-11-11'}),false)
})

test('não duplica conciliação repetida na consulta e oferece fallback legado de competência', () => {
  const c={id:'x',competencia:'04/2026',valor_cobrado:120,valor_glosa:10}
  const result=montarFechamentoMensal([c,c,{id:'y',data_competencia:'18/05/2026',valor_cobrado:200}])
  assert.equal(result.length,2)
  assert.equal(result[1].competencia,'2026-04')
  assert.equal(result[1].conciliacoes,1)
})

test('a consulta não usa coluna inexistente e o erro é visível na página', () => {
  const p=fs.readFileSync(new URL('../src/pages/app/FechamentoMensal.jsx',import.meta.url),'utf8')
  assert.match(p,/id,data_competencia,created_at/)
  assert.doesNotMatch(p,/\.select\('id,competencia,/)
  assert.match(p,/buscarTodasPaginas/)
  assert.match(p,/role="alert"/)
  assert.match(p,/Não foi possível consultar as conciliações/)
  assert.match(p,/data-manual-id="fechamento-tabela"/)
})
