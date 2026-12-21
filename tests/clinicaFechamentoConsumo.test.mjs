import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { selecionarItensFechamento, conferirConsumoFechamento } from '../src/lib/clinica/fechamentoConsumo.js'
const tenant='t'
const auth={id:'a',status:'autorizada',cobertura_inicio:'2026-12-01',cobertura_fim:'2026-12-31',validade_senha:'2026-12-31'}
const item=(id,quantidade=1,extra={})=>({id,codigo_tabela:'22',codigo_procedimento:'123',quantidade,data_execucao:'2026-12-19T12:00:00Z',metadata:{autorizacao_id:'a',autorizacao_item_id:'ai',autorizacao_status:'autorizado'},...extra})
const detalhe=(id,quantidade=1,extra={})=>({guia:{id:'g'+id,tenant_id:tenant},item:item(id,quantidade),autorizacao:auth,unidade:'U',convenio:'C',...extra})
const ai=(extra={})=>({id:'ai',autorizacao_id:'a',tenant_id:'t',codigo_tabela:'22',codigo_procedimento:'123',quantidade_autorizada:10,quantidade_utilizada:6,status:'autorizado',...extra})
const row=(r,extra={})=>({id:'origem'+r.item.id,situacao:'enviado',unidade:'U',convenio:'C',linhas:[{itemId:r.item.id,situacao:'enviado',detalhe:r}],...extra})
test('consumo agrupado entre guias, saldo atual não desconta novamente a quantidade do mês',()=>{
 const r=conferirConsumoFechamento([detalhe('1',2),detalhe('2',3)],[ai()],tenant)
 assert.equal(r.grupos.length,1);assert.equal(r.grupos[0].quantidadeGuia,5);assert.equal(r.grupos[0].saldo,4)
 assert.equal(r.semConsumoConfirmado,0);assert.equal(r.grupos[0].avisos.length,0)
})
test('excesso distribuído entre guias é detectado mesmo quando cada guia cabe individualmente',()=>{
 const r=conferirConsumoFechamento([detalhe('1',4),detalhe('2',4)],[ai()],tenant)
 assert.equal(r.grupos[0].quantidadeGuia,8);assert.ok(r.grupos[0].avisos.some(a=>a.includes('supera a utilização')))
})
test('código apenas não prova consumo, despesas e autorização fora do escopo não entram',()=>{
 const r=conferirConsumoFechamento([detalhe('1',1,{item:item('1',1,{metadata:{}})}),detalhe('2',1,{autorizacao:null}),detalhe('3',1,{item:item('3',1,{codigo_tabela:'20'})})],[ai()],tenant)
 assert.equal(r.grupos.length,0);assert.equal(r.semConsumoConfirmado,2);assert.equal(r.despesasExcluidas,1)
})
test('item de outro tenant, autorização diferente, cobertura e quantidade ausente são inconclusivos',()=>{
 const outro=conferirConsumoFechamento([detalhe('1')],[ai({tenant_id:'outro'})],tenant)
 assert.equal(outro.semConsumoConfirmado,1);assert.equal(outro.grupos.length,0)
 const r=conferirConsumoFechamento([detalhe('1',1,{item:item('1',1,{data_execucao:'2027-01-02'})})],[ai({quantidade_utilizada:null})],tenant)
 assert.equal(r.grupos[0].saldo,null);assert.ok(r.linhas[0].avisos.some(a=>a.includes('cobertura')));assert.ok(r.grupos[0].avisos.some(a=>a.includes('indisponível')))
 const dif=conferirConsumoFechamento([detalhe('1',1,{item:item('1',1,{metadata:{autorizacao_id:'b',autorizacao_item_id:'ai',autorizacao_status:'autorizado'}})})],[ai()],tenant)
 assert.equal(dif.semConsumoConfirmado,1)
})
test('seleção não inclui itens duplicados, escopo distinto, origem inconsistente ou item sem vínculo',()=>{
 const r=selecionarItensFechamento([row(detalhe('1')),row(detalhe('1')),row(detalhe('2')),row(detalhe('3'),{situacao:'inconsistente'}),row(detalhe('4',1,{guia:{tenant_id:'outro'}})),{situacao:'sem_item',linhas:[{situacao:'sem_item'}]}],tenant)
 assert.deepEqual(r.map(i=>i.item.id),['2'])
})
test('consulta limitada e paginada, reaproveita cálculo de preço, não consulta senha ou altera registros',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const svc=read('src/services/clinicaFechamentoService.js')
 assert.match(svc,/selecionados.length>100/);assert.match(svc,/mapearComLimiteClinica\(selecionados,3/)
 assert.match(svc,/conferirPrecoItemAuditoriaClinica/);assert.match(svc,/clinica_autorizacao_itens/)
 assert.doesNotMatch(svc,/senha_autorizacao|\.insert\(|\.update\(|\.delete\(/)
 assert.match(read('src/components/clinica/CentralFechamentoClinica.jsx'),/ConferenciaConsumoFechamento/)
})

test('data sem hora preserva dia civil para a vigência do contrato',async()=>{
 const {dataHoraPrecoAuditoria,compararPrecoAuditoria}=await import('../src/lib/clinica/auditoriaPreFaturamento.js')
 assert.equal(dataHoraPrecoAuditoria('2026-12-01'),'2026-12-01T15:00:00.000Z')
 assert.equal(dataHoraPrecoAuditoria('2026-02-30'),null)
 assert.equal(dataHoraPrecoAuditoria('2026-12-01T01:00:00Z'),'2026-12-01T01:00:00.000Z')
 assert.equal(compararPrecoAuditoria({valor_total:-1},{valor_total:5}).situacao,'inconclusivo')
})
