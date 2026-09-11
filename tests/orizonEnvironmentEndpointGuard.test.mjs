import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const transport = fs.readFileSync(new URL('../supabase/functions/_shared/tissTransport.ts', import.meta.url), 'utf8')
const migration = fs.readFileSync(new URL('../supabase/migrations/20260911161000_orizon_endpoint_environment_consistency.sql', import.meta.url), 'utf8')
const providerPanel = fs.readFileSync(new URL('../src/components/integracoes/OrizonProviderPanel.jsx', import.meta.url), 'utf8')

test('endpoint oficial Orizon é derivado do ambiente e versão, não de URL oficial obsoleta salva', () => {
  assert.match(transport, /const effectiveOrizonEndpoint = /)
  assert.match(transport, /const canonical = orizonEndpointPreset\(config\?\.versao_padrao, config\?\.integration_environment, kind\)/)
  assert.match(transport, /return isManagedOrizonEndpoint\(validated\) \? canonical : validated/)
  assert.match(transport, /wsp\.hom\.orizonbrasil\.com\.br/)
  assert.match(transport, /wsp\.orizonbrasil\.com\.br/)
})

test('transporte Orizon exige certificado cliente mTLS e mantém gzip', () => {
  assert.match(transport, /Certificado digital Orizon não configurado/)
  assert.match(transport, /client = Deno\.createHttpClient\(\{ cert, key \}\)/)
  assert.match(transport, /gzip: options\.gzip \?\? orizonRequiresGzip\(config\)/)
  assert.match(transport, /headers\['Content-Encoding'\] = 'gzip'/)
})

test('migration corrige ambiente, normaliza auth e suspende coleta sem certificado', () => {
  assert.match(migration, /integration_environment/)
  assert.match(migration, /wsp\.hom\.orizonbrasil\.com\.br/)
  assert.match(migration, /wsp\.orizonbrasil\.com\.br/)
  assert.match(migration, /tissSolicitaDemonstrativo/)
  assert.match(migration, /normalize_orizon_authentication_mode/)
  assert.match(migration, /new\.auth_type := 'BASIC'/)
  assert.match(migration, /new\.basic_auth_mode := 'TISS_HEADER'/)
  assert.match(migration, /sincronizacao_automatica = false/)
  assert.match(migration, /certificado_base64/)
  assert.match(migration, /aguardando_configuracao/)
})

test('painel só considera Orizon pronto com login, chave e certificado', () => {
  assert.match(providerPanel, /provider\?\.certificado_configurado\s*&&\s*provider\?\.login_configurado\s*&&\s*provider\?\.chave_transmissao_configurada/)
  assert.match(providerPanel, /Login \+ Chave de Transmissão e certificado digital cliente/)
})
