import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {acaoFechamentoAdministrativo,podeRegistrarFechamento,possuiRessalvas,mudouComposicao} from '../src/lib/clinica/fechamentoAdministrativo.js'
const c=(situacao='sem_registro',extra={})=>({situacao,pode_registrar:true,fotografia:{lotes_ativos:1,composicao:'a'},...extra})
test('somente perfis autorizados e transições válidas, fechamento sem lote não é permitido',()=>{
 assert.equal(acaoFechamentoAdministrativo(c()),'fechado')
 assert.equal(acaoFechamentoAdministrativo(c('fechado')),'reaberto')
 assert.equal(acaoFechamentoAdministrativo(c('reaberto')),'fechado')
 assert.equal(acaoFechamentoAdministrativo(c('sem_registro',{pode_registrar:false})),null)
 assert.equal(acaoFechamentoAdministrativo(c('sem_registro',{fotografia:{lotes_ativos:0}})),null)
})
test('justificativa e ciência explícita são obrigatórias',()=>{
 assert.equal(podeRegistrarFechamento(c(),'  ',true),false)
 assert.equal(podeRegistrarFechamento(c(),'teste',false),false)
 assert.equal(podeRegistrarFechamento(c(),'a'.repeat(501),true),false)
 assert.equal(podeRegistrarFechamento(c(),'teste',true),true)
})
test('ressalvas e mudança de composição não são aprovação de faturamento',()=>{
 assert.equal(possuiRessalvas({lotes_abertos:1}),true)
 assert.equal(possuiRessalvas({guias_repetidas:1}),true)
 assert.equal(possuiRessalvas({lotes_divergentes:0}),false)
 assert.equal(mudouComposicao(c('fechado',{fotografia_registrada:{composicao:'b'}})),true)
 assert.equal(mudouComposicao(c('fechado',{fotografia_registrada:{composicao:'a'}})),false)
})
test('UI usa somente RPCs de registro e distingue competência fiscal de origem',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const svc=read('src/services/clinicaFechamentoAdministrativoService.js')
 assert.match(svc,/clinica_registrar_fechamento/);assert.doesNotMatch(svc,/\.from\(|transmitir|\.update\(/)
 const ui=read('src/components/clinica/RegistroFechamentoClinica.jsx')
 assert.match(ui,/pacienteId\?/);assert.match(ui,/competência fiscal/);assert.match(ui,/podeRegistrarFechamento/)
 const sql=read('supabase/migrations/20261221113019_clinica_fechamento_administrativo.sql')
 assert.match(sql,/enable row level security/);assert.match(sql,/pg_advisory_xact_lock/);assert.match(sql,/COMPOSICAO_FECHAMENTO_DESATUALIZADA/)
 assert.doesNotMatch(sql,/update public\.clinica_|delete from public\.clinica_|insert into public\.clinica_/i)
})

test('comparativo fiscal diferencia ausência de fotografia e zero, com deltas monetários em centavos',async()=>{
 const {compararFotografiasFiscais,checklistFiscal}=await import('../src/lib/clinica/fechamentoAdministrativo.js')
 const f={fotografia:{lotes_ativos:1,lotes_abertos:0,lotes_divergentes:1,guias_repetidas:0,valor_declarado:'10.10'},fotografia_registrada:{valor_declarado:'10.20',lotes_abertos:2}}
 const m=compararFotografiasFiscais(f)
 assert.equal(m.find(r=>r.id==='valor_declarado').delta,-0.1)
 assert.equal(m.find(r=>r.id==='lotes_abertos').delta,-2)
 assert.equal(m.find(r=>r.id==='lotes_ativos').delta,null)
 const checks=checklistFiscal(f)
 assert.equal(checks.find(r=>r.id==='lotes_abertos').situacao,'ok')
 assert.equal(checks.find(r=>r.id==='lotes_divergentes').situacao,'conferir')
 assert.equal(checks.find(r=>r.id==='lotes_rejeitados').situacao,'inconclusivo')
})
test('relatório fiscal reutiliza consulta autorizada, limita paralelismo, não registra fechamento',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8')
 const svc=read('src/services/clinicaFechamentoAdministrativoService.js')
 const trecho=svc.slice(svc.indexOf('export async function consultarRelatorioFiscal'))
 assert.match(trecho,/mapearComLimiteClinica\(escopos,3/)
 assert.match(trecho,/consultarFechamentoAdministrativo/)
 assert.doesNotMatch(trecho,/registrarFechamentoAdministrativo|justificativa|historico/)
 assert.match(read('src/components/clinica/RelatorioFechamentoFiscal.jsx'),/montarWorkbookAuditoria/)
})
