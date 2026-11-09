import test from 'node:test'
import assert from 'node:assert/strict'
import { resumirPagamentosCentral, temPagamentoRegistrado } from '../src/lib/operacao/centralPagamentos.js'

test('apresenta pagamento em lote sem glosa somente com data real/histórico', () => {
  const a = resumirPagamentosCentral({ conciliacoes:[
    {id:'l1',valor_pago:100.15,valor_glosa:0,valor_glosa_original:0,data_pagamento_realizada:'2026-10-15'},
    {id:'l2',valor_pago:50,valor_glosa:10,valor_glosa_original:10,data_pagamento_realizada:'2026-10-16'},
    {id:'l3',valor_pago:30,valor_glosa:0,valor_glosa_original:0,data_pagamento_realizada:null},
  ]})
  assert.equal(a.total_pago_registrado, 150.15)
  assert.equal(a.total_pago_sem_glosa, 100.15)
  assert.equal(a.total_pago_com_glosa_ou_divergencia, 50)
  assert.equal(a.pagamento_sem_evidencia, 30)
  assert.equal(a.lotes_sem_glosa, 1)
})
test('não classifica como sem glosa pagamento de lote com glosa detalhada', () => {
  const a = resumirPagamentosCentral({
    conciliacoes: [
      {id:'l1',valor_pago:500,valor_glosa:0,valor_glosa_original:0,data_pagamento_realizada:'2026-10-15'},
      {id:'l2',valor_pago:100,valor_glosa:0,valor_glosa_original:0,historico_pagamentos:[{valor:100}]},
    ],
    glosas:[
      {id:'g1',conciliacao_id:'l1',valor:30,status:'pendente'},
      {id:'g2',conciliacao_id:'l1',valor:20,status:'em_recurso'},
      {id:'g3',conciliacao_id:'l2',valor:10,status:'cancelada'},
    ],
  })
  assert.equal(a.total_pago_registrado,600)
  assert.equal(a.total_pago_sem_glosa,100)
  assert.equal(a.lotes_divergencia_cabecalho,1)
  assert.equal(a.valor_divergencia_cabecalho,500)
  assert.equal(a.lotes_sem_glosa,1)
})
test('contabiliza pagamento uma vez por conciliação mesmo com várias glosas e linhas duplicadas', () => {
  const a = resumirPagamentosCentral({ conciliacoes:[
    {id:'l1',valor_pago:120,data_pagamento_realizada:'2026-10-20'},
    {id:'l1',valor_pago:120,data_pagamento_realizada:'2026-10-20'},
  ],glosas:[{conciliacao_id:'l1',valor:30},{conciliacao_id:'l1',valor:25}]})
  assert.equal(a.total_pago_registrado,120)
  assert.equal(a.total_pago_com_glosa_ou_divergencia,120)
  assert.equal(a.lotes_pagos,1)
})
test('data prevista sem pagamento real não conta como recebimento', () => {
  assert.equal(temPagamentoRegistrado({ data_pagamento:'2026-11-10' }),false)
  assert.equal(temPagamentoRegistrado({ data_pagamento_realizada:'2026-10-29' }),true)
})
