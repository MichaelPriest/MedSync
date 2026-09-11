import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20260911004500_tiss_email_notifications.sql')
const cleanupMigration = read('supabase/migrations/20260911015000_tiss_email_authorize_edge.sql')
const notifier = read('supabase/functions/tiss-email-notifier/index.ts')
const authorize = read('supabase/functions/tiss-email-authorize/index.ts')
const relay = read('api/tiss-email-send.js')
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

test('envio usa Gmail SMTP da Vercel e não depende de chaves Supabase na Vercel', () => {
  assert.match(notifier, /MEDSYNC_EMAIL_RELAY_URL/)
  assert.match(notifier, /\/api\/tiss-email-send/)
  assert.match(notifier, /gmail_smtp_vercel/)
  assert.doesNotMatch(notifier, /GMAIL_SMTP_APP_PASSWORD|RESEND_API_KEY/)
  assert.match(relay, /smtp\.gmail\.com/)
  assert.match(relay, /GMAIL_SMTP_USER/)
  assert.match(relay, /GMAIL_SMTP_APP_PASSWORD/)
  assert.match(relay, /MEDSYNC_EMAIL_FROM/)
  assert.match(relay, /STARTTLS/)
  assert.match(relay, /AUTH LOGIN/)
  assert.match(relay, /tiss-email-authorize/)
  assert.doesNotMatch(relay, /VITE_SUPABASE_URL|VITE_SUPABASE_ANON_KEY|SUPABASE_SERVICE_ROLE_KEY/)
  assert.match(migration, /O processamento financeiro nunca depende do envio do e-mail/)
})

test('Edge de autorização só libera usuário ativo do mesmo tenant com token do evento', () => {
  assert.match(authorize, /\.from\('tiss_email_notificacoes'\)/)
  assert.match(authorize, /\.eq\('dispatch_token', dispatchToken\)/)
  assert.match(authorize, /event\.status !== 'enviando'/)
  assert.match(authorize, /\.from\('profiles'\)/)
  assert.match(authorize, /\.eq\('tenant_id', event\.tenant_id\)/)
  assert.match(authorize, /\.eq\('status', 'ativo'\)/)
  assert.match(authorize, /preferences\.notificacoes_tiss_email === false/)
  assert.match(relay, /Entrega não autorizada/)
  assert.match(relay, /subject\.startsWith\('\[MedSync\]'\)/)
  assert.match(cleanupMigration, /drop function if exists public\.authorize_tiss_email_delivery/)
})

test('funções internas são publicadas sem JWT e workflow não depende de Resend', () => {
  assert.match(config, /\[functions\.tiss-email-notifier\][\s\S]*verify_jwt = false/)
  assert.match(config, /\[functions\.tiss-email-authorize\][\s\S]*verify_jwt = false/)
  assert.match(workflow, /supabase functions deploy tiss-email-notifier/)
  assert.match(workflow, /supabase functions deploy tiss-email-authorize/)
  assert.doesNotMatch(workflow, /RESEND_API_KEY|Configure transactional email secrets/)
})
