import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {agruparDivergenciasFechamento,podeEncaminharDivergencia,sugestaoDivergenciaFechamento} from '../src/lib/clinica/fechamentoDivergencias.js'
const linha=(id,g='G',opts={})=>({item:{id},guia:{id:g,tenant_id:'T',unidade_id:'U',convenio_id:'C',status:'rascunho'},cobrado:10,esperado:12,situacao:'divergente',consultadoEm:'2026-12-21T10:00:00Z',...opts})
test('agrupa uma vez por guia, separa histórico e soma diferenças sem compensar',()=>{
 const rs=agruparDivergenciasFechamento([linha('1'),linha('2','G',{cobrado:13}),linha('3','G',{recuperado:true,cobrado:1}),linha('4','H',{situacao:'igual'})],'T')
 assert.equal(rs.length,1)
 assert.deepEqual(rs[0].atuais,{itens:2,abaixo:2,acima:1})
 assert.deepEqual(rs[0].historicos,{itens:1,abaixo:11,acima:0})
 const nota=sugestaoDivergenciaFechamento(rs[0],'2026-12')
 assert.match(nota,/2 item\(ns\)/);assert.match(nota,/2,00/);assert.match(nota,/1,00/);assert.doesNotMatch(nota,/11,00/)
 assert.match(nota,/Não representa glosa/);assert.ok(nota.length<=500)
})
test('só encaminha guia aberta com consulta desta sessão; outros estados e rascunhos permanecem consultivos',()=>{
 const a=linha('1','A',{recuperado:true}),b=linha('2','B',{consultadoEm:undefined}),c=linha('3','C'),d=linha('4','D')
 c.guia.status='enviada';d.guia.status='pronta_envio'
 const grupos=agruparDivergenciasFechamento([a,b,c,d],'T')
 assert.equal(grupos.length,4);assert.equal(grupos[0].id,'D')
 assert.deepEqual(grupos.filter(podeEncaminharDivergencia).map(r=>r.id),['D'])
 assert.equal(sugestaoDivergenciaFechamento(grupos.find(g=>g.id==='A'),'2026-12'),'')
 assert.equal(sugestaoDivergenciaFechamento(grupos[0],'inválido'),'')
})
test('não aceita valores inválidos, inconclusivos, duplicados, outro tenant ou escopo inconsistente',()=>{
 const x=linha('5','X');x.guia.tenant_id='outro'
 const z=linha('8','Z');z.guia.unidade_id='outra'
 const grupos=agruparDivergenciasFechamento([linha('1','A',{cobrado:null}),linha('2','B',{esperado:10}),linha('3','C',{situacao:'inconclusivo'}),linha('4','D'),linha('4','E'),x,linha('6','F',{esperado:-1}),linha('7','Z'),z],'T')
 assert.deepEqual(grupos,[])
})
test('interface reutiliza formulário e consulta existentes sem operação automática de escrita',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const ui=read('src/components/clinica/DivergenciasContratuaisFechamento.jsx')
 const form=read('src/components/clinica/TratamentoAuditoriaGuia.jsx')
 assert.match(ui,/consultarTratamentosAuditoria/);assert.match(ui,/<TratamentoAuditoriaGuia/)
 assert.doesNotMatch(ui,/registrarTratamentoAuditoria|supabase|transmitir/)
 assert.match(form,/onClick=\{\(\)=>setJustificativa\(sugestao\)\}/)
 assert.match(form,/onSubmit=\{salvar\}/)
 assert.match(read('src/components/clinica/ConferenciaConsumoFechamento.jsx'),/<DivergenciasContratuaisFechamento/)
})
