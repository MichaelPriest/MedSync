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
