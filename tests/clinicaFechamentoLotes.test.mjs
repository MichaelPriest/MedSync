import test from 'node:test'
import assert from 'node:assert/strict'
import { conferirLotesFechamento } from '../src/lib/clinica/fechamentoLotes.js'
const fixture=()=>({
  lotes:[{id:'l',tenant_id:'t',unidade_id:'u',convenio_id:'c',status:'pronto_envio',quantidade_guias:1,valor_total:'0.30'}],
  vinculos:[{id:'v',lote_id:'l',tenant_id:'t',guia_id:'g',valor_guia:'0.30'}],
  guias:[{id:'g',tenant_id:'t',unidade_id:'u',convenio_id:'c',status:'em_lote',valor_total:'0.30'}],
  itens:[{id:'i1',tenant_id:'t',guia_id:'g',valor_total:'0.10'},{id:'i2',tenant_id:'t',guia_id:'g',valor_total:'0.20'}]
})
const get=f=>conferirLotesFechamento(f)[0]
test('confere valores em centavos',()=>{const r=get(fixture());assert.equal(r.situacao,'coerente');assert.equal(r.registrado,0.30)})
test('divergências de cabeçalho e itens são detectadas',()=>{const f=fixture();f.lotes[0].quantidade_guias=2;f.lotes[0].valor_total='1.00';f.itens[0].valor_total='0.50';const r=get(f);assert.equal(r.situacao,'conferir');assert.equal(r.divergencias,1);assert.equal(r.motivos.length,3)})
test('guia indisponível, de outra unidade ou sem itens não é aprovada',()=>{for(const change of [f=>f.guias=[],f=>f.guias[0].unidade_id='outra',f=>f.itens=[]]){const f=fixture();change(f);const r=get(f);assert.equal(r.situacao,'conferir');assert.equal(r.indisponiveis,1)}})
test('lote cancelado conserva conferência histórica sem comparar guia atual',()=>{const f=fixture();f.lotes[0].status='cancelado';f.guias=[];const r=get(f);assert.equal(r.situacao,'historico');assert.equal(r.indisponiveis,0)})
test('vínculos duplicados ou valor ausente não são certificados',()=>{const f=fixture();f.vinculos.push({...f.vinculos[0],id:'v2',valor_guia:null});const r=get(f);assert.equal(r.registrado,null);assert.equal(r.situacao,'conferir');assert.ok(r.motivos.some(m=>m.includes('mais de uma vez')))})
