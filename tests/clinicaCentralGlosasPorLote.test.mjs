import test from 'node:test'
import assert from 'node:assert/strict'
import { agruparCentralGlosasPorLote, filtrarLotesCentralGlosas, totaisCentralPorLote } from '../src/lib/operacao/lotesCentralGlosas.js'
import { montarCentralGlosas } from '../src/lib/operacao/centralGlosas.js'
const dados = {
  conciliacoes: [{id:'c1',numero_lote:'123',protocolo:'FAT-01',valor_glosa_aceito:30.25,unidade_id:'u1',data_competencia:'2026-12-01'}, {id:'c2',numero_lote:'123',unidade_id:'u2'}],
  glosas: [{id:'g1',conciliacao_id:'c1',codigo_glosa:'1401',valor:100.1},{id:'g2',conciliacao_id:'c1',codigo_glosa:'1402',valor:200.2},{id:'g3',conciliacao_id:'c2',valor:50},{id:'orfao',conciliacao_id:'ausente',valor:500}],
  recursos:[{id:'r1',numero_protocolo:'REC-1',glosa_id:'g1',valor_solicitado:100.1,valor_deferido:25.1,status:'aberto'},{id:'r2',numero_protocolo:'REC-2',glosa_id:'g1',valor_solicitado:10,status:'indeferido',valor_indeferido:10}],
}
const itens=montarCentralGlosas(dados)
test('uma conciliação vira um lote; mesmo número em outra unidade não é fundido',()=>{
  const lotes=agruparCentralGlosasPorLote([...itens,itens[0]])
  assert.equal(lotes.length,2)
  assert.equal(lotes[0].quantidade_glosas,2)
  assert.equal(lotes[0].quantidade_recursos,2)
  assert.equal(lotes[0].valor_glosa,300.3)
  assert.equal(lotes[0].valor_solicitado,110.1)
  assert.equal(lotes[0].valor_deferido,25.1)
  assert.equal(lotes[0].valor_indeferido,10)
  assert.equal(lotes[0].saldo_glosa_administrativo,275.2)
  assert.equal(lotes[0].etapa,'misto')
})
test('buscar código ou estado de uma glosa mantém o valor integral do lote',()=>{
  const lotes=agruparCentralGlosasPorLote(itens)
  for(const filtro of [{busca:'1402'},{filtro:'recurso_em_andamento'},{filtro:'misto'},{competencia:'2026-12'}]){
    const resultado=filtrarLotesCentralGlosas(lotes,filtro)
    assert.equal(resultado.length,1)
    assert.equal(resultado[0].valor_glosa,300.3)
  }
})
test('indicadores contam lotes, e não quantidade de glosas ou recursos',()=>{
  const totais=totaisCentralPorLote(agruparCentralGlosasPorLote(itens))
  assert.equal(totais.quantidade_lotes,2)
  assert.equal(totais.total_glosado,350.3)
  assert.equal(totais.em_recurso,1)
  assert.equal(totais.sem_recurso,2)
})

test('glosa aceita vem do total da conciliação uma única vez; protocolos são distintos e pesquisáveis',()=>{
  const g2 = {...itens[1], recursos:[{id:'r3',numero_protocolo:'REC-1'},{id:'r4',numero_protocolo:'  REC-2  '},{id:'r5',numero_protocolo:null}]}
  const lotes=agruparCentralGlosasPorLote([itens[0],g2,itens[2],itens[0]])
  assert.equal(lotes[0].valor_glosa_aceito,30.25)
  assert.equal(lotes[1].valor_glosa_aceito,null)
  assert.deepEqual(lotes[0].protocolos_recurso,['REC-1','REC-2'])
  assert.deepEqual(lotes[1].protocolos_recurso,[])
  for (const busca of ['REC-1','REC-2','FAT-01']) {
    assert.deepEqual(filtrarLotesCentralGlosas(lotes,{busca}).map(l=>l.id),['c1'])
  }
})
