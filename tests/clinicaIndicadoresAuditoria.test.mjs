import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { limitesAtividadeAuditoria, periodoAtividadeAuditoria, resumirCarteiraAuditoria, resumirAtividadeAuditoria, exportarIndicadoresAuditoria } from '../src/lib/clinica/indicadoresAuditoria.js'

const guia=(id,valor,status='pronta_envio',unidade='u1',convenio='c1')=>({id,tenant_id:'t1',unidade_id:unidade,convenio_id:convenio,numero_guia_prestador:id,valor_total:valor,status,paciente_nome:'DADO_RESTRITO'})
const r=(g,situacao='sem_alerta',tratamentoConsultado=true,tratamento=null)=>({guia:g,situacao,tratamentoConsultado,tratamento})
const resp=(id,situacao='revisado')=>({responsavel_id:id,responsavel_nome:'Mesmo nome',situacao})
const limites=limitesAtividadeAuditoria('2026-12-19','2026-12-20')
const ev=(id,guia_id,created_at,situacao,created_by='a')=>({id,guia_id,created_at,situacao,created_by,autor_nome:created_by})
test('janela usa dia de São Paulo e inclui último dia completo; valida datas e limita volume',()=>{
  assert.deepEqual(limites,{de:'2026-12-19T03:00:00.000Z',ate:'2026-12-21T03:00:00.000Z'})
  assert.deepEqual(periodoAtividadeAuditoria(new Date('2026-12-20T01:00:00Z')),{inicio:'2026-12-13',fim:'2026-12-19'})
  for(const [a,b] of [['2026-02-30','2026-03-01'],['2026-12-21','2026-12-20'],['2026-01-01','2026-12-20']])assert.throws(()=>limitesAtividadeAuditoria(a,b))
})
test('carteira não duplica guias, separa liberação e alerta mesmo com tratamento revisado',()=>{
  const a=r(guia('g1',0.1),'sem_alerta',true,resp('r1'))
  const b=r(guia('g2',0.2),'pendencia',true,resp('r1'))
  const c=r(guia('g3',7,'rascunho'),'sem_alerta',false)
  const d=r(guia('g4',null,'pendencia','u2'),'revisao')
  const res=resumirCarteiraAuditoria([a,b,c,d,a])
  assert.deepEqual(res.resumo,{total:4,comAlertas:2,liberadas:2,liberadasSemAlerta:1,valor:7.3,valorComAlertas:0.2,valorLiberadasSemAlerta:0.1,valorIndisponivel:1})
  assert.deepEqual(res.liberadas,[a])
  assert.equal(res.responsaveis.find(x=>x.id==='r1').revisado,2)
  assert.equal(res.responsaveis.find(x=>x.id==='nao_consultado').indisponivel,1)
  assert.equal(res.responsaveis.find(x=>x.id==='sem_responsavel').pendente,1)
  assert.equal(res.grupos.length,2)
})
test('agrupamento por identidade não mistura pessoas ou unidades com mesmo nome',()=>{
  const res=resumirCarteiraAuditoria([r(guia('g1',1),'sem_alerta',true,resp('r1')),r(guia('g2',2,'pronta_envio','u2'),'sem_alerta',true,resp('r2'))])
  assert.equal(res.responsaveis.length,2)
  assert.equal(res.grupos.length,2)
})
test('atividade conta transições, histórico anterior, reaberturas e autor verdadeiro',()=>{
  const eventos=[
    ev('1','g1','2026-12-18T03:00:00Z','pendente'),
    ev('2','g1','2026-12-19T03:00:00Z','em_tratamento'),
    ev('3','g1','2026-12-19T05:00:00Z','revisado','b'),
    ev('4','g1','2026-12-19T06:00:00Z','revisado','b'),
    ev('5','g1','2026-12-19T07:00:00Z','aguardando'),
    ev('6','g1','2026-12-19T09:00:00Z','revisado','b'),
    ev('7','g2','2026-12-20T03:00:00Z','revisado','b'),
    ev('8','g3','2026-12-21T03:00:00Z','revisado','b'),
  ]
  const res=resumirAtividadeAuditoria([...eventos].reverse().concat(eventos[2]),limites)
  assert.deepEqual(res.resumo,{eventos:6,guias:2,revisoes:3,reaberturas:1,medidas:2,horas:28,mediaHoras:14})
  const b=res.autores.find(x=>x.id==='b')
  assert.equal(b.guias,2);assert.equal(b.eventos,4);assert.equal(b.revisoes,3);assert.equal(b.mediaHoras,14)
  assert.equal(res.autores.find(x=>x.id==='a').reaberturas,1)
})
test('revisão anterior ao período não reaparece como nova, tempo desconhecido não vira zero',()=>{
  const res=resumirAtividadeAuditoria([
    ev('1','g1','2026-12-18T03:00:00Z','revisado'),
    ev('2','g1','2026-12-19T03:00:00Z','revisado'),
    ev('3','g2','2026-12-19T03:00:00Z','revisado'),
  ],limites)
  assert.equal(res.resumo.revisoes,1);assert.equal(res.resumo.medidas,0);assert.equal(res.resumo.mediaHoras,null)
  assert.equal(resumirAtividadeAuditoria([],limites).resumo.mediaHoras,null)
})
test('exportação inclui somente atividade consultada e não propaga paciente ou justificativa',()=>{
  const carteira=resumirCarteiraAuditoria([r(guia('g1',2))])
  const sem=exportarIndicadoresAuditoria(carteira,null,{})
  assert.equal(sem.Atividade,undefined)
  const com=exportarIndicadoresAuditoria(carteira,resumirAtividadeAuditoria([{...ev('1','g1','2026-12-19T03:00:00Z','revisado'),justificativa:'TEXTO_RESTRITO'}],limites),{inicio:'2026-12-19',fim:'2026-12-20'})
  assert.equal(com.Atividade.length,2)
  assert.doesNotMatch(JSON.stringify(com),/DADO_RESTRITO|TEXTO_RESTRITO/)
})
test('leitura paginada apenas da seleção, sem consultar justificativas nem escrever; UI evita resultado fora dos filtros',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
  const svc=read('src/services/clinicaAuditoriaIndicadoresService.js')
  const ui=read('src/components/clinica/IndicadoresAuditoria.jsx')
  const central=read('src/components/clinica/CentralAuditoriaPreFaturamento.jsx')
  assert.match(svc,/eq\('tenant_id',tenantId\).*in\('guia_id',lote\)/)
  assert.match(svc,/listarPorIdClinica\(\(\)=>consulta\(ativas\).lt\('created_at',limites.de\)/)
  assert.doesNotMatch(svc,/\.rpc\(|\.update\(|\.insert\(|\.delete\(|justificativa.*select/)
  assert.match(ui,/solicitacao\?\.registros===registros/)
  assert.match(ui,/resultado\?\.solicitacao===solicitacao/)
  assert.match(central,/registros=\{filtrados\}/)
})
