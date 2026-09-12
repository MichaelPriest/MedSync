import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { URL } from 'node:url'

const edge = fs.readFileSync(new URL('../supabase/functions/tiss-conciliation-prefill/index.ts', import.meta.url), 'utf8')
const ui = fs.readFileSync(new URL('../src/components/tiss/ConciliacaoWebserviceAssist.jsx', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/NovaConciliacao.jsx', import.meta.url), 'utf8')
const config = fs.readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8')

test('pré-cadastro consulta WebService sem mutar conciliações ou financeiro', () => {
  assert.match(edge, /somente_leitura:\s*true/)
  assert.match(edge, /pagamento_materializavel:\s*false/)
  assert.match(edge, /Status de protocolo não é evidência de pagamento/)
  assert.doesNotMatch(edge, /\.from\(['"]conciliacoes['"]\)\s*\.\s*(?:insert|update|upsert|delete)/s)
  assert.doesNotMatch(edge, /valor_pago\s*:/)
  assert.doesNotMatch(edge, /valor_glosa\s*:/)
})

test('pré-cadastro é genérico e resolve identidade pela unidade/convênio', () => {
  assert.match(edge, /convenios_integracao/)
  assert.match(edge, /convenios_unidades/)
  assert.match(edge, /configuredProviderCodes/)
  assert.match(edge, /withProviderCode/)
  assert.match(edge, /providerKey/)
  assert.match(edge, /unidade_convenio_codigo_canonico/)
  assert.match(edge, /provider:\s*isOrizonProvider\(scopedConfig\)\s*\?\s*'ORIZON'\s*:\s*'DIRECT'/)
  assert.match(edge, /extractOrizonFault/)
  assert.match(edge, /normalizeOrizonProtocolStatus/)
  assert.doesNotMatch(edge, /Unimed Seguros|Bradesco|PortoMed|Ita[uú]/i)
})

test('UI só habilita consulta após unidade, convênio, pré-nota e protocolo', () => {
  assert.match(ui, /convenioId/)
  assert.match(ui, /unidadeId/)
  assert.match(ui, /preNota/)
  assert.match(ui, /protocolo/)
  assert.match(ui, /Consultar WebService/)
  assert.match(ui, /Usar dados do WebService/)
  assert.match(ui, /Proteção financeira/)
})

test('Nova Conciliação persiste protocolo confirmado sem criar evidência de pagamento', () => {
  assert.match(page, /ConciliacaoWebserviceAssist/)
  assert.match(page, /pre_cadastro_webservice/)
  assert.match(page, /codigo_prestador_operadora:\s*webserviceAplicado/)
  assert.match(page, /protocolo:\s*formData\.protocolo\.trim\(\)\s*\|\|\s*null/)
  assert.match(page, /valor_pago:\s*0/)
  assert.match(page, /valor_glosa:\s*0/)
})

test('Edge Function de pré-cadastro exige JWT', () => {
  assert.match(config, /\[functions\.tiss-conciliation-prefill\][\s\S]*?verify_jwt\s*=\s*true/)
})