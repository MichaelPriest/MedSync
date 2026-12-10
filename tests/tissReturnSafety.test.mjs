import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const processor = read('supabase/functions/processar-tiss-retorno/index.ts')
const resource = read('supabase/functions/_shared/tissResourceApplication.ts')
const resourceParser = read('supabase/functions/_shared/tissResourceReturn.ts')
const schema = read('supabase/functions/_shared/tissSchemaValidation.ts')
const parser = read('supabase/functions/_shared/tiss-return.ts')

test('retorno financeiro recebido passa por XSD oficial antes de qualquer aplicação', () => {
  assert.match(processor, /validateTissPayload\(xml, normalized\.versao_tiss\)/)
  assert.match(processor, /validacao_xsd_ans/)
  assert.match(schema, /Validação XSD oficial não disponível/)
  assert.match(schema, /TISS_XSD_403_VERSION/)
})

test('análise de conta não transforma status de protocolo em pagamento', () => {
  const start = processor.indexOf('async function applyAnalysisReturn')
  const end = processor.indexOf('async function applyPaymentGuides', start)
  const body = processor.slice(start, end)
  assert.match(body, /valor_pago: currentPaid/)
  assert.match(body, /valor_pago_alterado: false/)
  assert.doesNotMatch(body, /paymentConfirmedByStatus|statusFallback|valor_pago: asNumber\(totals/)
})

test('glosa não é inferida por diferença e não ganha item genérico sem motivo', () => {
  assert.match(parser, /valor_glosa: valorGlosa,/)
  assert.doesNotMatch(parser, /Math\.max\(0, valorInformado - valorLiberado\)/)
  assert.match(processor, /const glosaBlocked = analysisPending \\|\\| glosaDivergente \\|\\| glosaSemDetalhamento/)
  assert.match(processor, /Nunca inventa uma glosa genérica/)
  assert.match(readFileSync(new URL('../supabase/functions/_shared/tissAnalysisApplication.ts', import.meta.url), 'utf8'), /const analysisBlocked = analysisPending \\|\\| Boolean\\(payload\\.glosa_divergente\\) \\|\\| Boolean\\(payload\\.glosa_sem_detalhamento\\)/)
  assert.doesNotMatch(processor, /sequencial_item:\s*'TOTAL'/)
})

test('status de recurso usa dm_statusProtocolo sem deferir ou indeferir valores', () => {
  assert.match(resourceParser, /\['situacaoRecurso', 'statusRecurso', 'recursoAcatado', 'situacaoProtocolo'\]/)
  assert.match(resource, /const status = statusOnly \? row\.status/)
  assert.match(resource, /status_operadora_tipo: statusOnly \? 'dm_statusProtocolo'/)
})

test('status de protocolo, recibos e erros técnicos não alteram valores financeiros', () => {
  assert.match(processor, /alteracao_financeira: false/)
  assert.match(processor, /RETORNO_TECNICO_INFORMATIVO, TISS_RETURN_TYPES\.ERRO_NEGOCIO/)
  assert.match(processor, /TISS_RETURN_TYPES\.STATUS_PROTOCOLO/)
  assert.match(processor, /TISS_RETURN_TYPES\.SITUACAO_DEMONSTRATIVO_RETORNO/)
})


test('glosa sem detalhamento fica apenas informativa e bloqueia aplicação financeira', () => {
  assert.match(parser, /glosa_sem_detalhamento: analises\.some\(\(item\) => item\.glosa_sem_detalhamento\)/)
  assert.match(processor, /Boolean\(payload\.glosa_sem_detalhamento\)/)
  assert.match(processor, /const glosaSemDetalhamento = isAnalysis && !analysisPending && !glosaDivergente/)
  assert.match(processor, /glosa_sem_detalhamento: glosaSemDetalhamento/)
  assert.match(processor, /glosa_sem_detalhamento: Boolean\(group\.glosa_sem_detalhamento\)/)
  assert.match(processor, /const glosaBlocked = analysisPending \\|\\| glosaDivergente \\|\\| glosaSemDetalhamento/)
  assert.match(processor, /valor_glosa: glosaBlocked \? asNumber\(conciliation\.valor_glosa\) : totalGlosa/)
  assert.match(processor, /valor_glosa_aplicavel: totalGlosa/)
})
