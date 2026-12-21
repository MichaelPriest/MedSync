import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { montarAntiguidadeAuditoria, resumirSituacoesHistoricasAuditoria, resumirAtividadeAuditoria, exportarIndicadoresAuditoria, resumirCarteiraAuditoria, limitesAtividadeAuditoria } from '../src/lib/clinica/indicadoresAuditoria.js'

const agora=new Date('2026-12-20T12:00:00Z')
const reg=(id,{criada='2026-12-01T12:00:00Z',execucoes=['2026-12-01'],valor=10,situacao='pendencia',convenio='c1',tenant='t1'}={})=>({
  guia:{id,tenant_id:tenant,convenio_id:convenio,created_at:criada,valor_total:valor,status:'pronta_envio'},situacao,itens:execucoes.map(data_execucao=>({data_execucao})),
})
const config=(prazo,tenant='t1',convenio='c1')=>({tenant_id:tenant,convenio_id:convenio,prazo_faturamento_dias:prazo})
test('idade conta dias civis em São Paulo, só guias com alertas, sem duplicar valores',()=>{
  const a=reg('a',{criada:'2026-12-13T03:00:00Z',valor:0.1})
  const b=reg('b',{criada:'2026-12-12T02:59:59Z',valor:0.2})
  const c=reg('c',{criada:'2026-12-05',valor:2,situacao:'sem_alerta'})
  const d=reg('d',{criada:null,valor:null})
  const f=reg('f',{criada:'2026-12-21'})
  const r=montarAntiguidadeAuditoria([a,b,c,d,f,a],null,agora)
  assert.equal(r.linhas.length,5)
  assert.deepEqual(r.faixas.find(x=>x.id==='0_7'),{id:'0_7',guias:1,valor:0.1,semValor:0})
  assert.equal(r.faixas.find(x=>x.id==='8_15').guias,1)
  assert.equal(r.faixas.find(x=>x.id==='indisponivel').guias,2)
  assert.equal(r.faixas.find(x=>x.id==='indisponivel').semValor,1)
  assert.equal(r.prazos.find(x=>x.id==='nao_consultado').guias,5)
})
test('prazo usa primeira execução e cadastro da organização sem inventar fallback',()=>{
  const r=montarAntiguidadeAuditoria([
    reg('a',{execucoes:['2026-12-15','2026-12-01T02:00:00Z']}),
    reg('b',{execucoes:['2026-12-06']}),
    reg('c',{execucoes:['2026-12-20'],convenio:'c2'}),
    reg('d',{convenio:'c3'}),
  ],[config(15),config(0,'t1','c2'),config(99,'outro','c3')],agora)
  const porId=id=>r.linhas.find(l=>l.id===id)
  assert.equal(porId('a').primeira,'2026-11-30')
  assert.equal(porId('a').restante,-5)
  assert.equal(porId('a').situacao,'ultrapassado')
  assert.equal(porId('b').restante,1)
  assert.equal(porId('b').situacao,'proximo')
  assert.equal(porId('c').restante,0)
  assert.equal(porId('d').situacao,'sem_configuracao')
  assert.equal(r.linhas[0].id,'a')
})
test('execução parcial, futura, ausente e configuração ambígua são inconclusivas',()=>{
  const rows=[reg('a',{execucoes:['2026-12-01',null]}),reg('b',{execucoes:['2026-12-21']}),reg('c',{execucoes:[]}),reg('d',{execucoes:['2026-02-30']})]
  assert.ok(montarAntiguidadeAuditoria(rows,[config(30)],agora).linhas.every(r=>r.situacao==='sem_execucao'))
  for(const cs of [[config(null)],[config('')],[config(-1)],[config(1),config(2)],[]])assert.ok(montarAntiguidadeAuditoria(rows,cs,agora).linhas.every(r=>r.situacao==='sem_configuracao'))
  assert.equal(montarAntiguidadeAuditoria([reg('g')],[config(60)],agora).linhas[0].situacao,'no_prazo')
})
test('histórico inclui guias fechadas, soma cada situação atual uma vez e não confunde com estado do evento',()=>{
  const eventos=[
    {id:'1',guia_id:'a',created_at:'2026-12-18T04:00:00Z',situacao:'pendente',guia:{status:'enviada'}},
    {id:'2',guia_id:'a',created_at:'2026-12-19T04:00:00Z',situacao:'revisado',guia:{status:'enviada'}},
    {id:'3',guia_id:'b',created_at:'2026-12-20T04:00:00Z',situacao:'revisado',guia:{status:'cancelada'}},
  ]
  const resumo=resumirAtividadeAuditoria(eventos,limitesAtividadeAuditoria('2026-12-19','2026-12-20'))
  assert.equal(resumo.resumo.guias,2)
  assert.equal(resumo.resumo.revisoes,2)
  assert.equal(resumo.resumo.mediaHoras,24)
  assert.deepEqual(resumirSituacoesHistoricasAuditoria(eventos),[{status:'cancelada',guias:1},{status:'enviada',guias:1}])
  const abas=exportarIndicadoresAuditoria(resumirCarteiraAuditoria([]),{...resumo,escopo:'historico',situacoesGuias:resumirSituacoesHistoricasAuditoria(eventos)},{inicio:'2026-12-19',fim:'2026-12-20'})
  assert.equal(abas.Histórico.length,3)
  assert.match(JSON.stringify(abas.Notas),/todas as situações/)
})
test('histórico usa FK e escopo das duas tabelas, consulta só eventos e não depende da fila aberta',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
  const svc=read('src/services/clinicaAuditoriaIndicadoresService.js')
  const historico=svc.slice(svc.indexOf('export async function consultarAtividadeHistoricaAuditoria'),svc.indexOf('export async function consultarPrazosAuditoria'))
  assert.match(historico,/clinica_guias_tiss!clinica_guia_eventos_guia_id_fkey!inner/)
  assert.match(historico,/eq\('tenant_id',tenantId\).*eq\('guia.tenant_id',tenantId\)/)
  assert.match(historico,/eq\('guia.unidade_id',unidadeId\)/)
  assert.match(historico,/eq\('guia.paciente_id',pacienteId\)/)
  assert.match(historico,/consulta\(\).in\('guia_id',ids.slice\(i,i\+100\)\).lt\('created_at',limites.de\)/)
  assert.doesNotMatch(historico,/pronta_envio|\.rpc\(|\.insert\(|\.update\(|\.delete\(/)
  assert.match(svc,/from\('clinica_convenio_configuracoes'\)/)
  assert.match(read('src/components/clinica/IndicadoresAuditoria.jsx'),/modoAtividade==='abertas'&&!r.total/)
})
