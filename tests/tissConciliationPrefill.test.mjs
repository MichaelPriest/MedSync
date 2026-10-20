import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { URL } from 'node:url'

const edge = fs.readFileSync(new URL('../supabase/functions/tiss-conciliation-prefill/index.ts', import.meta.url), 'utf8')
const ui = fs.readFileSync(new URL('../src/components/tiss/ConciliacaoWebserviceAssist.jsx', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/NovaConciliacao.jsx', import.meta.url), 'utf8')
const config = fs.readFileSync(new URL('../supabase/config.toml', import.meta.url), 'utf8')
const stagingMigration = fs.readFileSync(new URL('../supabase/migrations/20260912190420_tiss_prefill_guide_staging.sql', import.meta.url), 'utf8')

test('pré-cadastro consulta WebService sem mutar conciliações ou financeiro', () => {
  assert.match(edge, /somente_leitura:\s*true/)
  assert.match(edge, /pagamento_materializavel:\s*false/)
  assert.match(edge, /não são evidência de pagamento/)
  assert.doesNotMatch(edge, /\.from\(['"]conciliacoes['"]\)\s*\.\s*(?:insert|update|upsert|delete)/s)
  assert.doesNotMatch(edge, /valor_pago\s*:/)
})

test('pré-cadastro enriquece status com demonstrativo de análise para obter lote, guias e valores', () => {
  assert.match(edge, /requestDemonstrative/)
  assert.match(edge, /tipo:\s*'ANALISE_CONTA'/)
  assert.match(edge, /solicitacao_demonstrativo/)
  assert.match(edge, /parseAnalysisDemonstrative/)
  assert.match(edge, /extractGuideSummaries/)
  assert.match(edge, /quantidade_guias/)
  assert.match(edge, /valor_apresentado/)
  assert.match(edge, /STATUS_PROTOCOLO_TISS\+DEMONSTRATIVO_ANALISE_CONTA/)
  assert.match(edge, /valor_processado/)
  assert.match(edge, /valor_liberado/)
  assert.match(edge, /valor_glosa/)
})

test('falha ou indisponibilidade do demonstrativo de análise não transforma status em pagamento', () => {
  assert.match(edge, /fetchAnalysisEnrichment/)
  assert.match(edge, /disponivel:\s*false/)
  assert.match(edge, /Demonstrativo de análise indisponível/)
  assert.match(edge, /pagamento_materializavel:\s*false/)
  assert.match(edge, /demonstrativo de análise de conta não são evidência de pagamento/)
})

test('pré-cadastro é genérico e resolve identidade pela unidade/convênio', () => {
  assert.match(edge, /loadEffectiveIntegrationConfig/)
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
  assert.match(page, /valor_glosa:\s*pdfSolusImportacao\s*\?[\s\S]*?:\s*0/)
})

test('Usar dados prepara as guias retornadas e repara conciliação já existente', () => {
  assert.match(ui, /stage_tiss_prefill_guides/)
  assert.match(ui, /p_guias:\s*guias/)
  assert.match(ui, /p_numero_lote:\s*result\.numero_lote\s*\|\|\s*preNota/)
  assert.match(ui, /p_protocolo:\s*result\.protocolo\s*\|\|\s*protocolo/)
  assert.match(ui, /imported\s*>\s*0/)
  assert.match(ui, /foram importadas na conciliação já existente/)
  assert.match(stagingMigration, /create or replace function public\.stage_tiss_prefill_guides/)
  assert.match(stagingMigration, /medsync_attach_tiss_prefill_guides/)
  assert.match(stagingMigration, /trg_attach_tiss_prefill_guides_after_insert/)
  assert.match(stagingMigration, /medsync_normalize_conciliacao_lote/)
})

test('guias do pré-cadastro materializam somente identidade e valor informado', () => {
  assert.match(stagingMigration, /valor_informado_guia/)
  assert.match(stagingMigration, /status_conciliacao/)
  assert.match(stagingMigration, /'pendente'/)
  assert.match(stagingMigration, /'somente_identificacao', true/)
  assert.match(stagingMigration, /'analise_webservice'/)
  assert.doesNotMatch(stagingMigration, /valor_pago_guia/)
  assert.doesNotMatch(stagingMigration, /valor_liberado_guia/)
  assert.doesNotMatch(stagingMigration, /valor_glosa_guia/)
})

test('estágio de guias é isolado por tenant, usuário e identidade da cobrança', () => {
  assert.match(stagingMigration, /auth\.uid\(\)/)
  assert.match(stagingMigration, /p\.tenant_id/)
  assert.match(stagingMigration, /s\.user_id = p_user_id/)
  assert.match(stagingMigration, /s\.convenio_id = v_conc\.convenio_id/)
  assert.match(stagingMigration, /s\.unidade_id = v_conc\.unidade_id/)
  assert.match(stagingMigration, /btrim\(s\.protocolo\) = btrim/)
  assert.match(stagingMigration, /expires_at > now\(\)/)
})

test('Edge Function de pré-cadastro exige JWT', () => {
  assert.match(config, /\[functions\.tiss-conciliation-prefill\][\s\S]*?verify_jwt\s*=\s*true/)
})
