import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

const migration = read('supabase/migrations/20260914110000_tiss_integracao_por_unidade.sql')
const credentials = read('supabase/functions/_shared/tissCredentials.ts')
const integration = read('supabase/functions/integracao-tiss/index.ts')
const worker = read('supabase/functions/tiss-sync-worker/index.ts')
const autoConciliation = read('supabase/functions/_shared/tissAutoConciliation.ts')
const prefill = read('supabase/functions/tiss-conciliation-prefill/index.ts')
const transport = read('supabase/functions/_shared/tissTransport.ts')
const service = read('src/services/integracaoTissService.js')
const settingsPage = read('src/pages/app/ConfiguracoesIntegracao.jsx')

test('override de unidade fica em tabela isolada sem multiplicar convenios_integracao', () => {
  assert.match(migration, /create table if not exists public\.convenios_integracao_unidades/i)
  assert.doesNotMatch(migration, /alter table public\.convenios_integracao\s+add column if not exists unidade_id/i)
  assert.match(migration, /revoke all on table public\.convenios_integracao_unidades from anon, authenticated/i)
  assert.match(migration, /unique \(tenant_id, convenio_id, unidade_id\)/i)
})

test('resolver exige vínculo da unidade ao convênio e aplica override sobre o padrão', () => {
  assert.match(credentials, /requireIntegrationUnitForConvenio/)
  assert.match(credentials, /from\('convenios_unidades'\)/)
  assert.match(credentials, /from\('convenios_integracao_unidades'\)/)
  assert.match(credentials, /_unit_config_id/)
  assert.match(credentials, /_inherited_from_default/)
  assert.match(credentials, /merged\.integration_provider = base\.integration_provider/)
})

test('runtime grava e remove credenciais da unidade somente na tabela de overrides', () => {
  assert.match(integration, /from\('convenios_integracao_unidades'\)[\s\S]{0,160}\.insert\(/)
  assert.match(integration, /from\('convenios_integracao_unidades'\)[\s\S]{0,160}\.delete\(\)/)
  assert.match(integration, /A unidade selecionada não está vinculada a este convênio|requireIntegrationUnitForConvenio/)
  assert.match(integration, /Este protocolo está vinculado a mais de uma unidade/)
  assert.match(integration, /credenciais_por_unidade: true/)
})

test('worker separa consultas por unidade e não confunde valor pago com evidência', () => {
  assert.match(worker, /\.eq\('unidade_id', unidadeId\)/)
  assert.match(worker, /const paymentEvidence =/)
  assert.match(worker, /metadata\?\.demonstrativos_pagamento/)
  assert.match(worker, /paymentEvidence\(row\) && expected > 0/)
  assert.match(worker, /persistSyncState/)
  assert.match(worker, /from\('convenios_integracao_unidades'\)/)
})

test('conciliação automática permanece na unidade que originou a consulta', () => {
  assert.match(autoConciliation, /unidadeId\?: string/)
  assert.match(autoConciliation, /criterio: 'unidade_informada'/)
  assert.match(autoConciliation, /query = query\.eq\('unidade_id', trim\(unidadeId\)\)/)
  assert.match(worker, /unidadeId,\s*providerCode:/)
})

test('prefill usa configuração efetiva da unidade', () => {
  assert.match(prefill, /loadEffectiveIntegrationConfig/)
  assert.match(prefill, /integracao_escopo/)
  assert.match(prefill, /integracao_herdada_padrao/)
  assert.doesNotMatch(prefill, /resolveSharedIntegrationCredentials\(admin, storedConfig\)/)
})

test('cache OAuth diferencia escopos de credencial por unidade', () => {
  assert.match(transport, /_unit_config_id \|\| config\?\._requested_unidade_id \|\| config\?\.id/)
  assert.match(transport, /\[credentialScope, tokenUrl, clientId\]\.join\('\|'\)/)
})

test('frontend e serviço transportam unidade sem expor segredos', () => {
  assert.match(service, /unidade_id: unidadeId/)
  assert.match(service, /remover_configuracao_unidade/)
  assert.match(settingsPage, /Padrão da operadora/)
  assert.match(settingsPage, /Credencial própria/)
  assert.match(settingsPage, /integration_provider/)
  assert.match(settingsPage, /delete payload\[key\]/)
})
