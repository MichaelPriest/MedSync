import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { limitesFechamento,montarFechamento,resumirFechamento } from '../src/lib/clinica/fechamentoCompetencia.js'
const scope={tenant_id:'t',unidade_id:'u',convenio_id:'c',paciente_id:'p'}
const data='2026-12-20T12:00:00Z'
const ag=(id)=>({...scope,id,inicio:data,status:'atendido',procedimento_executado_id:'e'+id})
const at=(id,agenda_id=id)=>({...scope,id:'at'+id,agenda_id,codigo_atendimento:id,status:'encerrado',data_entrada:data})
const g=(id,atendimento_id,status='pronta_envio',extra={})=>({...scope,id,atendimento_id,status,numero_guia_prestador:id,...extra})
const i=(id,guia_id,extra={})=>({id,tenant_id:'t',guia_id,codigo_tabela:'22',codigo_procedimento:'123',quantidade:1,valor_total:12.34,...extra})
const e=(id,guia_id,guia_item_id)=>({id:'e'+id,tenant_id:'t',paciente_id:'p',atendimento_id:'at'+id,status:'executado',codigo_tabela:'22',codigo_tuss:'123',quantidade:1,guia_id,guia_item_id})
const l=(id,status)=>({...scope,id,numero_lote:id,status,competencia:'2027-01'})
const v=(id,guia_id,lote_id)=>({id,tenant_id:'t',guia_id,lote_id})
const vazios={agendas:[],atendimentos:[],execucoes:[],guias:[],itens:[],autorizacoes:[],vinculos:[],lotes:[]}
const montar=arg=>montarFechamento({...vazios,...arg})
test('mês de origem usa São Paulo e virada anual',()=>{
  assert.deepEqual(limitesFechamento('2026-12'),{de:'2026-12-01T03:00:00.000Z',ate:'2027-01-01T03:00:00.000Z'})
  assert.throws(()=>limitesFechamento('2026-13'))
})
test('agenda sem atendimento, execução sem item e atendimento manual são distintos',()=>{
 const rows=montar({agendas:[{...ag('1'),procedimento_executado_id:null},ag('2')],atendimentos:[at('2'),at('3',null)],execucoes:[e('2',null,null)]})
 assert.equal(rows.length,3)
 assert.equal(rows.find(r=>r.id==='agenda:1').situacao,'sem_atendimento')
 assert.equal(rows.find(r=>r.id==='agenda:2').situacao,'sem_item')
 assert.equal(rows.find(r=>r.id==='atendimento:at3').situacao,'sem_execucao')
 assert.equal(resumirFechamento(rows).total.valorItens,0)
})
test('sessões compartilhadas contam seus itens individualmente e preservam competência do lote',()=>{
 const rows=montar({agendas:[ag('1'),ag('2')],atendimentos:[at('1'),at('2')],execucoes:[e('1','g','i1'),e('2','g','i2')],guias:[g('g','at1','enviada')],itens:[i('i1','g'),i('i2','g',{origem_atendimento_id:'at2'}),i('extra','g',{valor_total:100})],vinculos:[v('v','g','l')],lotes:[l('l','enviado')]})
 assert.ok(rows.every(r=>r.situacao==='enviado'&&r.lotes[0].competencia==='2027-01'))
 const total=resumirFechamento(rows).total
 assert.equal(total.valorItens,24.68);assert.equal(total.enviado,2);assert.equal(total.valorSemEnvio,0)
})
test('consolidação resolve cópia exata e ignora valor do original cancelado',()=>{
 const arg={agendas:[ag('1')],atendimentos:[at('1')],execucoes:[e('1','origem','i1')],guias:[g('origem','at1','cancelada',{consolidada_na_guia_id:'raiz'}),g('raiz','at2','pronta_envio')],itens:[i('i1','origem'),i('copia','raiz',{origem_item_id:'i1',origem_guia_id:'origem',origem_atendimento_id:'at1'})]}
 const rows=montar(arg)
 assert.equal(rows[0].situacao,'liberada');assert.equal(rows[0].valorItens,12.34);assert.equal(rows[0].valorSemEnvio,12.34)
 assert.equal(montar({...arg,itens:[...arg.itens,i('copia2','raiz',{origem_item_id:'i1',origem_guia_id:'origem',origem_atendimento_id:'at1'})]})[0].situacao,'inconsistente')
 assert.equal(montar({...arg,guias:[arg.guias[0],{...arg.guias[1],paciente_id:'outro'}]})[0].valorItens,0)
})
test('vínculo duplicado de item, lote cancelado, rejeitado e múltiplos ativos não fabricam envio',()=>{
 const arg={agendas:[ag('1')],atendimentos:[at('1')],execucoes:[e('1','g','i1')],guias:[g('g','at1')],itens:[i('i1','g')]}
 assert.equal(montar({...arg,vinculos:[v('1','g','l')],lotes:[l('l','cancelado')]})[0].situacao,'liberada')
 assert.equal(montar({...arg,vinculos:[v('1','g','l')],lotes:[l('l','rejeitado')]})[0].situacao,'rejeitado')
 assert.equal(montar({...arg,vinculos:[v('1','g','l'),v('2','g','m')],lotes:[l('l','pronto_envio'),l('m','enviado')]})[0].situacao,'inconsistente')
 const dup=montar({...arg,execucoes:[e('1','g','i1'),{...e('1','g','i1'),id:'dup'}]})
 assert.equal(dup[0].situacao,'inconsistente');assert.equal(dup[0].valorItens,0)
})
test('escopo divergente e autorização de outro paciente não confirmam vínculo',()=>{
 const arg={agendas:[ag('1')],atendimentos:[at('1')],execucoes:[e('1','g','i1')],guias:[g('g','at1','pronta_envio',{autorizacao_id:'au'})],itens:[i('i1','g')],autorizacoes:[{id:'au',tenant_id:'t',convenio_id:'c',status:'autorizada',atendimento:{...scope,paciente_id:'outro'}}]}
 assert.deepEqual(montar(arg)[0].autorizacoes,['vinculo_nao_confirmado'])
 assert.equal(montar({...arg,atendimentos:[{...at('1'),unidade_id:'outra'}]})[0].situacao,'inconsistente')
})
test('consultas paginadas por tenant e origens concluídas, sem escrita nem segredos',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const svc=read('src/services/clinicaFechamentoService.js')
 assert.match(svc,/eq\('tenant_id',tenantId\)/);assert.match(svc,/eq\('status','atendido'\)/)
 assert.match(svc,/is\('agenda_id',null\).in\('status',\['pronto_faturar','encerrado'\]\)/)
 assert.match(svc,/listarPorIdClinica/);assert.match(svc,/origem_item_id:metadata->>origem_item_guia_id/)
 assert.doesNotMatch(svc,/senha_autorizacao|\.rpc\(|\.insert\(|\.update\(|\.delete\(/)
 assert.match(read('src/pages/app/clinica/FaturamentoClinicaTiss.jsx'),/tab === 'fechamento'/)
})
