import test from 'node:test'
import assert from 'node:assert/strict'
import { unidadesAutorizadasCentral, restringirCentralGlosas, filtrarOrigemCentral } from '../src/lib/operacao/escopoCentralGlosas.js'
import { montarCentralGlosas, totaisCentralGlosas } from '../src/lib/operacao/centralGlosas.js'

const c = (id,clinica_lote_id,unidade_id='u1',tenant_id='t1')=>({id,clinica_lote_id,unidade_id,tenant_id})
const g = (id,conciliacao_id,unidade_id='u1',tenant_id='t1')=>({id,conciliacao_id,unidade_id,tenant_id,valor:100})
const r = (id, glosa_id, conciliacao_id, unidade_id='u1',tenant_id='t1')=>({id,glosa_id,conciliacao_id,unidade_id,tenant_id,status:'deferido',valor_solicitado:50,valor_deferido:50})
const dados={
  conciliacoes:[c('a','lote-clinico'),c('b',null),c('c',null,'u2'),c('d',null,'u1','t2')],
  glosas:[g('g1','a'),g('g2','b'),g('g3','c','u2'),g('g4','d','u1','t2'),g('g5','c'),g('g6','ausente')],
  recursos:[r('r1','g1','a'),r('r2','g2','b'),r('r3','g1','a','u2'),r('r4','g1','b'),r('r5','g2','b','u1','t2')],
}

test('autoriza apenas unidades verificadas, inclusive seleção explícita',async()=>{
  const consultar=async id=>id==='u1'
  assert.deepEqual(await unidadesAutorizadasCentral({unidades:['u1','u2','u1'],consultar}),['u1'])
  await assert.rejects(()=>unidadesAutorizadasCentral({unidadeId:'u2',unidades:['u1','u2'],consultar}),/não autorizado/)
  await assert.rejects(()=>unidadesAutorizadasCentral({unidadeId:'outro',unidades:['u1'],consultar}),/fora da organização/)
})
test('erro na verificação de unidade não libera a consulta',async()=>{
  await assert.rejects(()=>unidadesAutorizadasCentral({unidades:['u1'],consultar:async()=>{throw Error('timeout')}}),/timeout/)
})
test('mostra glosas clínicas e externas da mesma unidade sem duplicar',()=>{
  const escopo=restringirCentralGlosas(dados,'t1',['u1'])
  const itens=montarCentralGlosas(escopo)
  assert.deepEqual(itens.map(i=>i.glosa.id),['g1','g2'])
  assert.equal(totaisCentralGlosas(itens).total_glosado,200)
  assert.equal(totaisCentralGlosas(itens).total_deferido,100)
  assert.equal(filtrarOrigemCentral(itens,'clinica').length,1)
  assert.equal(filtrarOrigemCentral(itens,'demais').length,1)
  assert.equal(filtrarOrigemCentral(itens,'todos').length,2)
})
test('não mistura recursos de outros tenants, unidades ou conciliações',()=>{
  const escopo=restringirCentralGlosas(dados,'t1',['u1'])
  assert.deepEqual(escopo.recursos.map(i=>i.id),['r1','r2'])
  assert.deepEqual(restringirCentralGlosas(dados,'t1',[]).glosas,[])
})
