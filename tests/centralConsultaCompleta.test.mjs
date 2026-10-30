import test from 'node:test'
import assert from 'node:assert/strict'
import { buscarTodasPaginas } from '../src/lib/operacao/centralConsultaCompleta.js'

test('busca mais de 1000 registros em páginas sem truncar soma', async () => {
  const full = Array.from({length:2201},(_,i)=>({id:'g-'+i,valor:1}))
  const r=await buscarTodasPaginas(()=>({range:async(a,b)=>({data:full.slice(a,b+1),error:null})}),{tamanho:900})
  assert.equal(r.error,null)
  assert.equal(r.data.length,2201)
  assert.equal(r.data.reduce((n,v)=>n+v.valor,0),2201)
})
test('falha sem calcular somas parciais se página falhar', async () => {
  const r=await buscarTodasPaginas(()=>({range:async(a)=> a ? {error:{message:'Erro de rede'},data:null}: {data:Array.from({length:2},(_,id)=>({id})),error:null}}),{tamanho:2})
  assert.equal(r.data.length,0)
  assert.equal(r.error.message,'Erro de rede')
})
