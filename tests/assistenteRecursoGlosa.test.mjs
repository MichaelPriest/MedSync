import assert from 'node:assert/strict'
import test from 'node:test'
import { motivosGlosa, sugerirRecursoGlosa } from '../src/utils/assistenteRecursoGlosa.js'

const row = { id:'g1', guia:'123', codigo:'84250925', tabela:'00', dataRealizacao:'2026-06-25', glosa:140, informado:140, liberado:0, quantidade:1, valoresConfirmados:true, status:'comparado', valorUnitario:140, valorContratado:140, diferenca:0 }
test('motivos múltiplos são preservados sem duplicar a glosa', () => {
  const g={codigo_glosa:'1414',metadata:{codigos_glosa_demonstrativo:['1414','1705']}}
  const r=sugerirRecursoGlosa({...row,quantidade:0,status:'referencia',valorContratado:null,diferenca:null},g)
  assert.deepEqual(motivosGlosa(g),['1414','1705'])
  assert.equal(r.status,'documentacao')
  assert.match(r.justificativa,/validade da senha/)
  assert.match(r.justificativa,/quantidade efetivamente comprovada/)
  assert.ok(!r.justificativa.includes('referência contratual calculada'))
  assert.ok(r.pendencias.some(p=>p.includes('quantidade')))
  assert.equal(r.evidencias.filter(e=>e.includes('Glosa registrada')).length,1)
})
test('1705 com comparação completa e valor igual tem indício, não garantia', () => {
  const g={codigo_glosa:'1705'}
  const r=sugerirRecursoGlosa(row,g)
  assert.equal(r.status,'favoravel')
  assert.match(r.justificativa,/R\$ 140,00/)
  assert.match(r.justificativa,/Solicitamos reanálise/)
  assert.equal(r.pendencias.length,0)
})
test('cobrança acima da tarifa é marcada para revisão, não como glosa indevida', () => {
  const r=sugerirRecursoGlosa({...row,diferenca:20,valorContratado:120},{codigo_glosa:'1705'})
  assert.equal(r.status,'divergencia')
  assert.doesNotMatch(r.justificativa,/glosa indevida/)
})
test('fatos ausentes, código desconhecido e falta de contrato não viram afirmações', () => {
  const r=sugerirRecursoGlosa({id:'x',glosa:140,guia:'numero-de-guia',status:'sem_referencia'},{codigo_glosa:'9999'})
  assert.equal(r.status,'documentacao')
  assert.doesNotMatch(r.justificativa,/numero-de-guia|referência contratual calculada/)
  assert.ok(r.justificativa.length<=500)
  assert.ok([...r.justificativa].every(char=>char.codePointAt(0)<=255))
})
test('não modifica entrada, mesmo com código de glosa múltiplo', () => {
  const g=Object.freeze({codigo_glosa:'1414',metadata:Object.freeze({codigos_glosa_demonstrativo:Object.freeze(['1705'])})})
  const frozen=Object.freeze({...row})
  sugerirRecursoGlosa(frozen,g)
  assert.equal(frozen.glosa,140)
  assert.equal(g.codigo_glosa,'1414')
})
