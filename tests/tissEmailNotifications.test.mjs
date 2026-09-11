import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20260911004500_tiss_email_notifications.sql')
const notifier = read('supabase/functions/tiss-email-notifier/index.ts')
const config = read('supabase/config.toml')
const workflow = read('.github/workflows/deploy-tiss-runtime.yml')

test('fila é criada somente após retorno WebService TISS processado e é idempotente por mensagem', () => {
  assert.match(migration, /new\.status_processamento <> 'processado'/)
  assert.match(migration, /metadata->>'coleta_automatica'/)
  assert.match(migration, /unique \(tiss_mensagem_id\)/)
  assert.match(migration, /metadata #> '\{aplicacao,conciliacoes\}'/)
  assert.match(migration, /trg_tiss_email_notificacao/)
  assert.match(migration, /medsync-tiss-email-retry/)
  assert.match(migration, /status = 'enviando'/)
  assert.match(migration, /interval '15 minutes'/)
})

test('notifier envia aos usuários ativos, respeita opt-out e não expõe dados de paciente', () => {
  assert.match(notifier, /\.from\('profiles'\)/)
  assert.match(notifier, /\.eq\('status', 'ativo'\)/)
  assert.match(notifier, /preferences\.notificacoes_tiss_email !== false/)
  assert.doesNotMatch(notifier, /nome_beneficiario|numero_carteira|cns/i)
  assert.match(notifier, /Dados pessoais de pacientes não são enviados por e-mail/)
})

test('email traz os detalhes financeiros, guias, recursos e link da conciliação', () => {
  for (const field of [
    'valor_cobrado', 'valor_pago', 'valor_glosa', 'valor_tributos', 'valor_glosa_aceito',
    'valor_solicitado', 'valor_deferido', 'valor_indeferido', 'valor_recurso_em_aberto',
    'guias_tiss', 'data_pagamento_realizada', 'numero_lote', 'protocolo', 'data_competencia',
  ]) assert.match(notifier, new RegExp(field))
  assert.match(notifier, /\/conciliacao\/detalhes\//)
  assert.match(notifier, /Pagamento identificado neste retorno/)
  assert.match(notifier, /Glosa informada neste retorno/)
})

test('envio usa Resend com idempotência e falha não interfere na conciliação', () => {
  assert.match(notifier, /https:\/\/api\.resend\.com\/emails/)
  assert.match(notifier, /RESEND_API_KEY/)
  assert.match(notifier, /MEDSYNC_EMAIL_FROM/)
  assert.match(notifier, /Idempotency-Key/)
  assert.match(notifier, /aguardando_configuracao/)
  assert.match(migration, /O processamento financeiro nunca depende do envio do e-mail/)
})

test('função interna é publicada sem JWT apenas com token de capacidade por evento', () => {
  assert.match(config, /\[functions\.tiss-email-notifier\][\s\S]*verify_jwt = false/)
  assert.match(notifier, /dispatch_token/)
  assert.match(notifier, /\^\[0-9a-f\]\{48\}\$/i)
  assert.match(workflow, /supabase functions deploy tiss-email-notifier/)
})
