import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const page = read('src/pages/app/clinica/AtendimentosClinica.jsx')
const service = read('src/services/clinicaProntuarioService.js')
const rpcMigration = read('supabase/migrations/20260926204500_clinica_procedimentos_executados_materializacao_tiss.sql')

test('front usa a mesma regra de registro assinado da RPC: evolução OU anamnese', () => {
  assert.match(rpcMigration, /clinica_prontuario_evolucoes/)
  assert.match(rpcMigration, /clinica_anamneses/)
  assert.match(service, /evolucaoAssinada \|\| anamneseAssinada/)
  assert.match(page, /const temRegistroAssinado = prontidaoEncerramento\.temRegistroAssinado/)
})

test('encerramento bloqueia rascunhos antes do clique e mostra onde corrigir', () => {
  assert.match(service, /prescricoesRascunho/)
  assert.match(service, /documentosRascunho/)
  assert.match(page, /bloqueiosEncerramento/)
  assert.match(page, /setTab\(item\.tab\)/)
  assert.match(page, /disabled=\{encerrando \|\| !podeEncerrar\}/)
})

test('modal de finalização permite completar os dados TISS de atendimentos legados', () => {
  assert.match(page, /Dados TISS do fechamento/)
  assert.match(page, /tissIndicadorAcidente/)
  assert.match(page, /tissTipoConsulta/)
  assert.match(page, /tissRegimeAtendimento/)
  assert.match(page, /atendimentoRn/)
  assert.match(page, /Complete os dados TISS antes de encerrar/)
})

test('guia é sincronizada depois dos dados TISS e antes do RPC de encerramento', () => {
  const closeBlock = page.slice(page.indexOf('const encerrar = async'), page.indexOf('const salvarSinais'))
  const updateIndex = closeBlock.indexOf('atualizarDadosTissAtendimentoClinica')
  const guideIndex = closeBlock.indexOf('gerarGuiaRascunhoClinica')
  const closeIndex = closeBlock.indexOf('encerrarAtendimentoAmbulatorialClinica')
  assert.ok(updateIndex >= 0 && guideIndex > updateIndex && closeIndex > guideIndex)
})

test('erros de encerramento são traduzidos para mensagens acionáveis', () => {
  assert.match(service, /ATENDIMENTO_SEM_REGISTRO_CLINICO_ASSINADO/)
  assert.match(service, /PRESCRICOES_EM_RASCUNHO/)
  assert.match(service, /DOCUMENTOS_CLINICOS_EM_RASCUNHO/)
  assert.match(service, /CONVENIO_SEM_VERSAO_TISS_VIGENTE/)
})
