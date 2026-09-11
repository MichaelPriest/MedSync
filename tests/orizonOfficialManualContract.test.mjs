import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('endpoints Orizon 4.02/4.03 seguem os manuais oficiais atuais', () => {
  const source = read('supabase/functions/_shared/tissProviders/orizon.ts')
  assert.match(source, /const host = homolog \? 'wsp\.hom\.orizonbrasil\.com\.br' : 'wsp\.orizonbrasil\.com\.br'/)
  assert.doesNotMatch(source, /wsp-hom\.orizonbrasil\.com\.br/)
  assert.match(source, /const demonstrativeBase = homolog \? 'fature\/tiss' : 'tiss'/)
  assert.match(source, /solicitacao_demonstrativo: `https:\/\/\$\{host\}:6281\/\$\{demonstrativeBase\}\/v\$\{token\}\/tissSolicitaDemonstrativo`/)
})

test('migration corrige trigger legado e configuração sem alterar finanças', () => {
  const migration = read('supabase/migrations/20260911132500_orizon_manual_402_403_corrections.sql')
  assert.match(migration, /wsp\.hom\.orizonbrasil\.com\.br:6281\/tiss\/v40200\/tissEnviaRecursoGlosa/)
  assert.doesNotMatch(migration, /wsp-hom\.orizonbrasil\.com\.br/)
  assert.match(migration, /wsp\.orizonbrasil\.com\.br:6281\/tiss\/v40300\/tissSolicitaDemonstrativo/)
  assert.match(migration, /cnpj_prestador = null/)
  assert.match(migration, /in \('005711', '421715'\)/)
  assert.doesNotMatch(migration, /valor_pago|valor_pago_guia|data_pagamento_realizada/)
})

test('Orizon usa login/chave no cabeçalho TISS e gzip no transporte', () => {
  const tiss = read('supabase/functions/_shared/tiss.ts')
  const transport = read('supabase/functions/_shared/tissTransport.ts')
  assert.match(tiss, /orizonTransmissionKeyHash/)
  assert.match(tiss, /<tiss:loginSenhaPrestador>/)
  assert.match(tiss, /<tiss:loginPrestador>/)
  assert.match(tiss, /<tiss:senhaPrestador>/)
  assert.match(transport, /gzip:\s*options\.gzip \?\? orizonRequiresGzip\(config\)/)
  assert.match(transport, /headers\['Content-Encoding'\] = 'gzip'/)
})

test('smoke Orizon exige código explícito quando há múltiplas identidades', () => {
  const smoke = read('supabase/functions/tiss-orizon-smoke/index.ts')
  assert.match(smoke, /config = withProviderCode\(config, providerCode\)/)
  assert.match(smoke, /mappings\.length > 1/)
  assert.match(smoke, /Informe codigo_prestador_operadora explicitamente para o teste/)
  assert.match(smoke, /persistiu_retorno:\s*false/)
  assert.match(smoke, /alterou_financeiro:\s*false/)
})
