import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { montarAgendaDashboard,montarSerieDashboard,montarAuditoriaDashboard,abaFaturamentoClinica } from '../src/lib/clinica/dashboardClinica.js'
import { janelaDashboardClinica } from '../src/lib/clinica/consultasClinica.js'
const hoje='2026-12-21'
const agora='2026-12-21T15:00:00Z'
const sessao=(id,inicio,status,profissional_id='p')=>({id,inicio,status,profissional_id})
test('dashboard: próximas sessões excluem passado e situações encerradas; atraso e profissional são independentes',()=>{
 const agenda=[
  sessao('1','2026-12-21T13:00:00Z','agendado',null),
  sessao('2','2026-12-21T17:00:00Z','confirmado'),
  sessao('3','2026-12-21T16:00:00Z','agendado'),
  sessao('4','2026-12-21T17:00:00Z','atendido'),
  sessao('5','2026-12-21T18:00:00Z','faltou',null),
  sessao('6','2026-12-21T18:00:00Z','cancelado',null),
  sessao('7','2026-12-21T15:00:00Z','presente'),
  sessao('8','2026-12-21T02:59:00Z','agendado'),
  sessao('9','2026-12-21T17:00:00Z','outro'),
 ]
 const r=montarAgendaDashboard(agenda,hoje,agora)
 assert.deepEqual(r.proximos.map(x=>x.id),['3','2'])
 assert.equal(r.atrasados,1);assert.equal(r.semProfissional,1)
 assert.equal(r.total,8);assert.equal(r.naoCancelados,7)
 assert.deepEqual(r.totais,{agendado:2,confirmado:1,presente:1,atendido:1,faltou:1,cancelado:1,outros:1})
})
test('dashboard: série de sete dias usa São Paulo, exclui cancelamentos e soma centavos sem inventar preços',()=>{
 const janela=janelaDashboardClinica(new Date(agora))
 const agenda=[sessao('1','2026-12-21T02:59:00Z','atendido'),sessao('2','2026-12-21T03:00:00Z','confirmado'),sessao('3','2026-12-21T03:00:00Z','cancelado')]
 const guias=[0.1,0.2,null,'',-9].map(valor_total=>({created_at:'2026-12-21T03:00:00Z',status:'rascunho',valor_total}))
 guias.push({created_at:agora,status:'cancelada',valor_total:100})
 const s=montarSerieDashboard(agenda,guias,janela.dias)
 assert.equal(s.length,7);assert.equal(s.at(-2).realizados,1)
 assert.deepEqual(s.at(-1),{data:hoje,dia:'21/12',agendamentos:1,realizados:0,guias:5,valor:0.3,semValor:3})
})
test('dashboard: prazos reaproveitam central, deduplicam guias e não presumem consultas incompletas',()=>{
 const r=(id,prazo_ate,situacao='em_analise',responsavel_id=null)=>({guia:{id,status:'pendencia'},tratamentoConsultado:true,tratamento:{prazo_ate,situacao,responsavel_id}})
 const vencida=r('a','2026-12-20')
 const registros=[vencida,vencida,r('b',hoje,'em_analise','p'),r('c','2026-12-24'),r('d',null),r('e','2026-12-25'),r('f','2026-12-20','revisado')]
 const out=montarAuditoriaDashboard(registros,hoje)
 assert.equal(out.total,6);assert.equal(out.semResponsavel,4)
 assert.deepEqual(out.prazos,{vencido:1,hoje:1,proximo:1,no_prazo:1,sem_prazo:1,revisado:1,fora:0,indisponivel:0})
 assert.throws(()=>montarAuditoriaDashboard([{...vencida,tratamentoConsultado:false}],hoje),/incompleta/)
 assert.equal(montarAuditoriaDashboard([],hoje).total,0)
})
test('dashboard: navegação restrita, consultas paginadas e leitura no escopo atual',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const service=read('src/services/clinicaDashboardService.js')
 const painel=read('src/components/clinica/PainelAuditoriaDashboard.jsx')
 const faturamento=read('src/pages/app/clinica/FaturamentoClinicaTiss.jsx')
 const dashboard=read('src/pages/app/clinica/DashboardClinica.jsx')
 assert.equal(abaFaturamentoClinica('auditoria'),'auditoria')
 assert.equal(abaFaturamentoClinica('fechamento'),'fechamento')
 for(const v of [null,'__proto__','https://outside.example'])assert.equal(abaFaturamentoClinica(v),'guias')
 assert.match(service,/eq\('tenant_id',tenantId\)/);assert.match(service,/eq\('unidade_id',unidadeId\)/)
 assert.match(service,/listarPorIdClinica/);assert.match(service,/consultarTratamentosAuditoria/)
 assert.doesNotMatch(service,/\.select\('\*|\.(insert|update|upsert|delete)\(/)
 assert.match(painel,/tab=auditoria/);assert.match(painel,/&prazo=/)
 assert.match(faturamento,/prazoInicial=\{prazoQuery\}/)
 assert.match(dashboard,/Promise\.allSettled/);assert.match(dashboard,/estado\?\.scope===scope/)
 assert.match(dashboard,/atual\.request/);assert.match(dashboard,/agenda\.proximos\.slice\(0,\s*5\)/)
})
