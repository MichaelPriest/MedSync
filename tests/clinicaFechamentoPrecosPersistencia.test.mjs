import test from 'node:test'
import assert from 'node:assert/strict'
import { assinaturaPreco, prepararRegistroPreco, recuperarBlocoPreco } from '../src/lib/clinica/fechamentoPrecosPersistencia.js'
const row=(id='a')=>({origem:'atendimento',guia:{id:'g',tenant_id:'t',unidade_id:'u',convenio_id:'c'},item:{id,codigo_tabela:'22',codigo_procedimento:'123',data_execucao:'2026-12-01T10:00:00Z',quantidade:1,valor_total:10,reducao_acrescimo:1},cobrado:10,esperado:12,situacao:'divergente',consultadoEm:'2026-12-21T10:00:00Z'})
test('checkpoint guarda apenas identidade, hash, data e referência',async()=>{
 const r=row(),s=await prepararRegistroPreco(r)
 assert.deepEqual(Object.keys(s).sort(),['assinatura','consultado_em','item_id','referencia'])
 assert.match(s.assinatura,/^[a-f0-9]{64}$/)
 const [rec]=await recuperarBlocoPreco([r],[s])
 assert.equal(rec.recuperado,true);assert.equal(rec.consultadoEm,r.consultadoEm);assert.equal(rec.cobrado,10);assert.equal(rec.esperado,12)
 await assert.rejects(prepararRegistroPreco(rec))
})
test('mudança de preço, fator, quantidade, data, procedimento, guia, convênio ou origem invalida o bloco',async()=>{
 const r=row(),s=await prepararRegistroPreco(r)
 for(const campos of [{valor_total:20},{reducao_acrescimo:2},{quantidade:2},{data_execucao:'2026-12-02'},{codigo_procedimento:'456'}]){
  assert.equal(await recuperarBlocoPreco([{...r,item:{...r.item,...campos}}],[s]),null)
 }
 for(const campos of [{id:'outro'},{convenio_id:'outro'},{unidade_id:'outro'},{tenant_id:'outro'}]){
  assert.equal(await recuperarBlocoPreco([{...r,guia:{...r.guia,...campos}}],[s]),null)
 }
 assert.notEqual(await assinaturaPreco({...r,origem:'outra'}),s.assinatura)
})
test('blocos incompletos ou duplicados não entram; inconclusivo permanece inconclusivo',async()=>{
 const a=row(),b={...row('b'),situacao:'inconclusivo',esperado:null,motivo:'erro privado'}
 const sa=await prepararRegistroPreco(a),sb=await prepararRegistroPreco(b)
 assert.equal(await recuperarBlocoPreco([a,b],[sa]),null)
 assert.equal(await recuperarBlocoPreco([a],[sa,sa]),null)
 const rs=await recuperarBlocoPreco([b,a],[sa,sb])
 assert.equal(rs[0].situacao,'inconclusivo');assert.equal(rs[0].cobrado,null);assert.equal(rs[0].esperado,null)
 assert.equal(rs[1].situacao,'divergente');assert.equal(sb.referencia,null);assert.ok(!JSON.stringify(sb).includes('erro privado'))
})
