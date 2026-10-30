import test from 'node:test'
import assert from 'node:assert/strict'
import { montarLotesGlosas, indicadoresLotesGlosas, filtrarLotesGlosas } from '../src/lib/operacao/centralLotesRelatorios.js'

test('usa o consolidado dos relatórios, base por lote e evidência da página Conciliações', () => {
  const lotes = montarLotesGlosas({
    conciliacoes:[
      {id:'a',numero_lote:'AMB/001',unidade_id:'u',convenio_id:'v',
        data_competencia:'2026-09-01',valor_cobrado:1000,valor_pago:700,
        valor_glosa:300,valor_glosa_original:500,valor_recurso_deferido:100,
        data_pagamento_realizada:'2026-10-21'},
      {id:'b',numero_lote:'AMB/002',unidade_id:'w',convenio_id:'v',
        data_competencia:'2026-10-01',valor_cobrado:500,valor_pago:300,
        valor_glosa:0,valor_glosa_original:0,data_pagamento_realizada:null},
    ],
    glosas:[{conciliacao_id:'a',valor:300},{conciliacao_id:'a',valor:300}],
    recursos:[{conciliacao_id:'a',valor_solicitado:100,valor_deferido:100,status:'deferido'}],
  })
  const stats = indicadoresLotesGlosas(lotes)
  assert.equal(stats.quantidade,2)
  assert.equal(stats.faturado,1500)
  assert.equal(stats.recebido,700)
  assert.equal(stats.glosa_atual,300)
  assert.equal(stats.glosa_original,500)
  assert.equal(stats.glosa_detalhada,600)
  assert.equal(stats.deferido,100)
  assert.equal(stats.divergencias,1)
  assert.equal(filtrarLotesGlosas(lotes,{unidade:'u'}).length,1)
  assert.equal(filtrarLotesGlosas(lotes,{status:'pagas'}).length,1)
  assert.equal(filtrarLotesGlosas(lotes,{status:'divergencias'}).length,1)
  assert.equal(filtrarLotesGlosas(lotes,{competenciaInicio:'2026-10-01'}).length,1)
})
test('recursos sem glosa_id permanecem considerados pelo vínculo de conciliação', () => {
  const [lote] = montarLotesGlosas({
    conciliacoes:[{id:'a',valor_glosa:50,valor_recurso:50,valor_recurso_deferido:20}],
    recursos:[{id:'r',conciliacao_id:'a',glosa_id:null,valor_solicitado:50,valor_deferido:20,status:'parcialmente_deferido'}],
  })
  assert.equal(lote.valor_deferido_consolidado,20)
  assert.equal(lote.qtd_recursos,1)
})
test('usa fallback do relatório quando recurso ainda não está materializado', () => {
  const [lote] = montarLotesGlosas({conciliacoes:[{id:'a',valor_recurso:100,valor_recurso_deferido:40,valor_glosa:60}]})
  assert.equal(lote.valor_recursado_consolidado,100)
  assert.equal(lote.valor_deferido_consolidado,40)
  assert.equal(lote.valor_recurso_aberto,60)
})
