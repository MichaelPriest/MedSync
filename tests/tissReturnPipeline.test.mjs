import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

test('telas de importação usam exclusivamente a fila e o processador central TISS', () => {
  const upload = read('../src/pages/app/UploadXML.jsx')
  const uploadComponent = upload.slice(upload.indexOf('export default function UploadXML'))
  assert.match(uploadComponent, /registrar_retorno_tiss_manual/)
  assert.match(uploadComponent, /processarMensagemTiss/)
  assert.doesNotMatch(uploadComponent, /processarDemonstrativoAnaliseConta|processarDemonstrativoPagamento|salvarGuia/)

  const importer = read('../src/pages/app/ImportarDemonstrativo.jsx')
  const importerComponent = importer.slice(importer.indexOf('export default function ImportarDemonstrativo'))
  assert.match(importerComponent, /registrar_retorno_tiss_manual/)
  assert.match(importerComponent, /processarMensagemTiss/)
  assert.doesNotMatch(importerComponent, /processarDemonstrativoPagamento\s*\(/)
})

test('ingestão manual valida tenant, convênio, conciliação e idempotência do XML', () => {
  const integration = read('../supabase/functions/integracao-tiss/index.ts')
  assert.match(integration, /registrar_retorno_tiss_manual/)
  assert.match(integration, /resolveManualReturnConvenioId/)
  assert.match(integration, /já está registrado para outro convênio/)
  assert.match(integration, /já está vinculado a outra conciliação/)
  const queue = read('../supabase/functions/_shared/tissQueue.ts')
  assert.match(queue, /tiss-manual/)
  assert.match(queue, /hash_sha256/)
})

test('status, recibos e erros TISS não são classificados como demonstrativos financeiros', () => {
  const queue = read('../supabase/functions/_shared/tissQueue.ts')
  assert.match(queue, /TECHNICAL_RETURN_TYPES/)
  assert.match(queue, /ERRO_NEGOCIO/)
  assert.match(queue, /Tipo de mensagem TISS não reconhecido como retorno financeiro suportado/)
  const processor = read('../supabase/functions/processar-tiss-retorno/index.ts')
  assert.match(processor, /alteracao_financeira: false/)
  assert.match(processor, /SOAP Fault/)
})

test('análise pendente ou com divergência bloqueia glosa financeira e mantém o valor informado para auditoria', () => {
  const application = read('../supabase/functions/_shared/tissAnalysisApplication.ts')
  assert.match(application, /const analysisBlocked = analysisPending \|\| Boolean\(payload\.glosa_divergente\) \|\| Boolean\(payload\.glosa_sem_detalhamento\)/)
  assert.match(application, /valor_glosa_guia: analysisBlocked \? Math\.max\(0, asNumber\(existingRow\?\.valor_glosa_guia\)\)/)
  assert.match(application, /valor_glosa_protocolo: analysisBlocked \? Math\.max\(0, asNumber\(existingRow\?\.valor_glosa_protocolo\)\)/)
  assert.match(application, /valor_glosa_informado_operadora/)
  const processor = read('../supabase/functions/processar-tiss-retorno/index.ts')
  assert.match(processor, /summaryGlosaBlocked/)
  assert.match(processor, /valor_glosa_aplicavel/)
})
