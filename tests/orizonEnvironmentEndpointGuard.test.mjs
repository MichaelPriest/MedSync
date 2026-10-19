import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const transport = fs.readFileSync(new URL('../supabase/functions/_shared/tissTransport.ts', import.meta.url), 'utf8')
const endpointMigration = fs.readFileSync(new URL('../supabase/migrations/20260911161000_orizon_endpoint_environment_consistency.sql', import.meta.url), 'utf8')
const authMigration = fs.readFileSync(new URL('../supabase/migrations/20260911203500_align_orizon_auth_modes_with_manual.sql', import.meta.url), 'utf8')
const providerPanel = fs.readFileSync(new URL('../src/components/integracoes/OrizonProviderPanel.jsx', import.meta.url), 'utf8')
const integration = fs.readFileSync(new URL('../supabase/functions/integracao-orizon/index.ts', import.meta.url), 'utf8')

test('endpoint oficial Orizon é derivado do ambiente e versão, não de URL oficial obsoleta salva', () => {
  assert.match(transport, /const effectiveOrizonEndpoint = /)
  assert.match(transport, /const canonical = orizonEndpointPreset\(config\?\.versao_padrao, config\?\.integration_environment, kind\)/)
  assert.match(transport, /return isManagedOrizonEndpoint\(validated\) \? canonical : validated/)
  assert.match(endpointMigration, /wsp\.hom\.orizonbrasil\.com\.br/)
  assert.match(endpointMigration, /wsp\.orizonbrasil\.com\.br/)
})

test('Orizon usa mTLS somente quando o modo selecionado é CERTIFICATE e mantém gzip', () => {
  assert.match(transport, /const authType = String\(config\?\.auth_type \|\| 'BASIC'\)\.toUpperCase\(\)/)
  assert.match(transport, /if \(orizon && authType === 'CERTIFICATE'\)/)
  assert.match(transport, /Certificado digital Orizon não configurado para o modo de autenticação por certificado/)
  assert.doesNotMatch(transport, /if \(orizon\) \{\s*if \(!trim\(config\?\.certificado_base64\)\)/)
  assert.match(transport, /gzip: options\.gzip \?\? orizonRequiresGzip\(config\)/)
  assert.match(transport, /headers\['Content-Encoding'\] = 'gzip'/)
})

test('correção preserva BASIC e CERTIFICATE sem reativar sincronização automaticamente', () => {
  assert.match(authMigration, /when upper\(coalesce\(new\.auth_type, 'BASIC'\)\) = 'CERTIFICATE' then 'CERTIFICATE'/)
  assert.match(authMigration, /else 'BASIC'/)
  assert.match(authMigration, /new\.basic_auth_mode := 'TISS_HEADER'/)
  assert.match(authMigration, /aguardando_teste/)
  assert.doesNotMatch(authMigration, /sincronizacao_automatica\s*=\s*true/)
})

test('painel considera pronta a credencial correspondente ao modo selecionado', () => {
  assert.match(integration, /auth_type: String\(config\?\.auth_type \|\| 'BASIC'\)\.toUpperCase\(\)/)
  assert.match(providerPanel, /authType === 'CERTIFICATE'/)
  assert.match(providerPanel, /Boolean\(provider\?\.certificado_configurado\)/)
  assert.match(providerPanel, /Boolean\(provider\?\.login_configurado && provider\?\.chave_transmissao_configurada\)/)
  assert.match(providerPanel, /Login \+ Chave MD5/)
  assert.match(providerPanel, /Certificado digital/)
})
