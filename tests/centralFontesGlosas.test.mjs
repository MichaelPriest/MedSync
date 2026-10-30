import test from 'node:test'
import assert from 'node:assert/strict'
import { auditarFontesGlosas } from '../src/lib/operacao/centralFontesGlosas.js'

test('não confunde glosa do lote com itens detalhados ou recurso deferido', () => {
  const r = auditarFontesGlosas({
    conciliacoes: [{ id:'c1', valor_glosa: 120, valor_glosa_original: 200, valor_recurso_deferido: 30 },
      { id:'c2', valor_glosa: 0, valor_glosa_original:0 }],
    glosas: [{ id:'g1', conciliacao_id:'c1', valor:200 },
      { id:'g2', conciliacao_id:'c1', valor:100 },
      { id:'g3', conciliacao_id:'c2', valor:50 }],
    recursos:[{ id:'r1', glosa_id:'g1',valor_deferido:25 },
      { id:'r2',glosa_id:null,valor_deferido:5 }],
    deferidoItensConsiderado: 25,
  })
  assert.equal(r.glosa_atual_lotes,120)
  assert.equal(r.glosa_original_lotes,200)
  assert.equal(r.glosas_detalhadas,350)
  assert.equal(r.deferido_lotes,30)
  assert.equal(r.deferido_recursos,30)
  assert.equal(r.deferido_itens_considerado,25)
  assert.equal(r.lotes_com_divergencia,2)
  assert.equal(r.lotes_detalhados_sem_glosa_cabecalho,1)
  assert.equal(r.valor_detalhado_sem_glosa_cabecalho,50)
  assert.equal(r.deferido_recursos_sem_glosa,5)
  assert.equal(r.qtd_recursos_sem_glosa,1)
})
test('valor de uma conciliação não se multiplica por quantidade de glosas', () => {
  const r = auditarFontesGlosas({
    conciliacoes:[{ id:'a',valor_glosa:100,valor_glosa_original:100,valor_recurso_deferido:20 },
      { id:'a',valor_glosa:100,valor_glosa_original:100,valor_recurso_deferido:20 }],
    glosas:[{conciliacao_id:'a',valor:50},{conciliacao_id:'a',valor:50}],
    recursos: [],
  })
  assert.equal(r.total_lotes,1)
  assert.equal(r.glosa_atual_lotes,100)
  assert.equal(r.glosas_detalhadas,100)
  assert.equal(r.lotes_com_divergencia,0)
})
