import assert from 'node:assert/strict'
import test from 'node:test'
import { resolveResourceEvidence, groupResourceItems } from '../supabase/functions/_shared/tissResourceEvidence.mjs'

const identity = { provider:'10001', operator:'20001' }
const glosa = { numero_guia_prestador:'10001', numero_guia_operadora:'20001', codigo_glosa:'1006', codigo_procedimento:'0084250895', sequencial_item:'2', codigo_tabela:'00', data_realizacao:'2026-06-12', quantidade_executada:1, valor_glosa:160 }
const second = { ...glosa, codigo_glosa:'1705', codigo_procedimento:'0084250909', sequencial_item:'3' }
const payload = (full = true) => ({ analises:[{ numero_protocolo:'123', guias:[{ numero_guia_prestador:'10001', numero_guia_operadora:'20001', motivos_glosa:full ? [{codigo_glosa:'1006'}] : [], valor_glosa_explicito:true, valor_glosa:320 }], glosas:[glosa,second] }] })
const resolve = (p, row = glosa, value = 160) => resolveResourceEvidence(p,'123',identity,{codigo_glosa:row.codigo_glosa, metadata:row},value)
const toItem = (e) => ({ numeroGuiaOrigem:identity.provider, numeroGuiaOperadora:identity.operator, codigoGlosa:e.item.codigo_glosa, valorRecursado:160, justificativa:'Revisão da glosa', escopoRecurso:e.mode, codigosGlosaGuia:e.reasons, valorGlosaGuia:e.guideTotal, sourceKey:e.sourceKey })

test('glosa integral com dois detalhes produz uma guia completa e não duplica valores', () => {
  const p = payload()
  p.analises[0].glosas = [ {...glosa, quantidade_executada:0}, {...second, quantidade_executada:0} ]
  const first = toItem(resolve(p))
  const other = toItem(resolve(p,second))
  const groups = groupResourceItems([first,other])
  assert.equal(groups.length,1)
  assert.equal(groups[0].mode,'guia')
  assert.deepEqual(groups[0].reasons,['1006'])
  assert.equal(groups[0].items.reduce((sum,i)=>sum+i.valorRecursado,0),320)
  assert.throws(()=>groupResourceItems([first]),/valor integral/)
  assert.throws(()=>groupResourceItems([first,first]),/duplicado/)
  assert.throws(()=>groupResourceItems([first,{...other,valorGlosaGuia:null}]),/divergente/)
  assert.throws(()=>groupResourceItems([first,{...other,codigosGlosaGuia:[]}]),/divergente/)
})
test('recurso por item mantém data, código e sequência originais', () => {
  const e = resolve(payload(false))
  assert.equal(e.mode,'item')
  assert.equal(e.item.data_realizacao,'2026-06-12')
  assert.equal(e.item.sequencial_item,'2')
  assert.equal(e.item.codigo_procedimento,'0084250895')
  assert.throws(()=>resolve(payload(false),glosa,161),/excede/)
  const p=payload(false)
  p.analises[0].glosas[0]={...glosa,quantidade_executada:0}
  assert.throws(()=>resolve(p),/Quantidade executada/)
  p.analises[0].glosas[0]={...glosa,data_realizacao:''}
  assert.throws(()=>resolve(p),/data/)
})
test('protocolo, identificação e glosa devem corresponder sem ambiguidade', () => {
  const p=payload()
  assert.throws(()=>resolveResourceEvidence(p,'456',identity,{codigo_glosa:'1006',metadata:glosa},160),/Guia não localizada/)
  p.analises[0].glosas.push(glosa)
  assert.throws(()=>resolve(p),/não localizado de forma única/)
})
