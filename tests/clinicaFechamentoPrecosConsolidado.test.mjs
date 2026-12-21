import test from 'node:test'
import assert from 'node:assert/strict'
import {blocosPrecos,validarBlocoPrecos,executarBlocosPrecos,consolidarBlocosPrecos} from '../src/lib/clinica/fechamentoPrecosConsolidado.js'
const item=(id,unidade='u',convenio='c')=>({guia:{id:'g'+id,tenant_id:'t',unidade_id:unidade,convenio_id:convenio},item:{id:String(id)},unidade:'Unidade',convenio:'Convênio'})
const resposta=(r,cobrado=10,esperado=12)=>({...r,cobrado,esperado,situacao:'divergente'})
test('blocos têm até 100 itens e são executados sequencialmente',async()=>{
 const itens=Array.from({length:205},(_,i)=>item(i)),blocos=blocosPrecos(itens)
 assert.deepEqual(blocos.map(b=>b.length),[100,100,5])
 let emAndamento=0,max=0;const indices=[]
 await executarBlocosPrecos({blocos,indices:[0,1,2,1],ativo:()=>true,consultar:async b=>{emAndamento++;max=Math.max(max,emAndamento);await Promise.resolve();emAndamento--;return b.map(r=>resposta(r))},aoConcluir:(i,rows)=>{indices.push(i);assert.equal(rows.length,blocos[i].length)}})
 assert.equal(max,1);assert.deepEqual(indices,[0,1,2])
})
test('resposta incompleta, duplicada, guia ou escopo diferente é rejeitada',()=>{
 const a=item('a'),b=item('b')
 assert.throws(()=>validarBlocoPrecos([a,b],[resposta(a)]))
 assert.throws(()=>validarBlocoPrecos([a,b],[resposta(a),resposta(a)]))
 assert.throws(()=>validarBlocoPrecos([a],[resposta({...a,guia:{...a.guia,tenant_id:'outro'}})]))
 assert.throws(()=>validarBlocoPrecos([a],[resposta({...a,guia:{...a.guia,id:'errado'}})]))
})
test('cancelamento descarta bloco em andamento e preserva os anteriores',async()=>{
 const blocos=[[item('a')],[item('b')],[item('c')]],recebidos=[]
 let ativo=true
 await executarBlocosPrecos({blocos,indices:[0,1,2],ativo:()=>ativo,consultar:async b=>{if(b[0].item.id==='b')ativo=false;return b.map(r=>resposta(r))},aoConcluir:i=>recebidos.push(i)})
 assert.deepEqual(recebidos,[0])
})
test('falha de bloco não elimina anterior e pode ser retomada depois',async()=>{
 const blocos=[[item('a')],[item('b')]],resultados={}
 await assert.rejects(executarBlocosPrecos({blocos,indices:[0,1],ativo:()=>true,consultar:async b=>b[0].item.id==='b'?[]:b.map(r=>resposta(r)),aoConcluir:(i,r)=>resultados[i]=r}))
 assert.deepEqual(Object.keys(resultados),['0'])
 await executarBlocosPrecos({blocos,indices:[1],ativo:()=>true,consultar:async b=>b.map(r=>resposta(r)),aoConcluir:(i,r)=>resultados[i]=r})
 assert.equal(consolidarBlocosPrecos(blocos.flat(),resultados).total.consultados,2)
})
test('consolidado distingue não consultado, inconclusivo e comparável, não mistura convênios de mesmo nome',()=>{
 const a=item('a'),b=item('b'),c=item('c'),d=item('d','u','outro')
 const r=consolidarBlocosPrecos([a,b,c,d],{0:validarBlocoPrecos([a,b,c],[resposta(a,0.1,0.3),resposta(b,0.3,0.1),resposta(c,10,null)])})
 assert.deepEqual(r.total,{itens:4,consultados:3,comparados:2,inconclusivos:1,divergentes:2,cobrado:0.4,referencia:0.4,abaixo:0.2,acima:0.2,pendentes:1})
 assert.equal(r.grupos.length,2);assert.equal(r.linhas.find(x=>x.item.id==='d').situacao,'nao_consultado')
})
test('recomparar substitui o bloco e não duplica valores',()=>{
 const a=item('a'),resultados={0:validarBlocoPrecos([a],[resposta(a,10,12)])}
 resultados[0]=validarBlocoPrecos([a],[resposta(a,10,11)])
 assert.equal(consolidarBlocosPrecos([a],resultados).total.abaixo,1)
})
