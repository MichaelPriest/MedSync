import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')

test('builder do recurso usa o webservice TISS versionado no servidor', () => {
  const source = read('supabase/functions/_shared/tissResourceRequest.ts')
  assert.match(source, /TISS_WEBSERVICE_CAPABILITIES\.RECURSO_GLOSA/)
  assert.match(source, /wrapper:\s*'loteRecursoGlosaWS'/)
  assert.match(source, /bodyElement:\s*'loteRecurso'/)
  assert.match(source, /<tiss:guiaRecursoGlosa>/)
  assert.match(source, /<tiss:numeroGuiaRecGlosaPrestador>/)
  assert.match(source, /<tiss:opcaoRecurso>/)
  assert.match(source, /<tiss:itensGuia>/)
  assert.match(source, /<tiss:valorTotalRecursado>/)
})

test('builder separa lote novo do recurso e lote de cobrança de origem', () => {
  const source = read('supabase/functions/_shared/tissResourceRequest.ts')
  assert.match(source, /resourceLot = trim\(input\?\.numeroLoteRecurso\) \|\| header\.sequence/)
  assert.match(source, /billingLots = \[\.\.\.new Set\(items\.map/)
  assert.match(source, /O recurso mistura .* lotes de cobrança originais/)
  assert.match(source, /numero_lote_cobranca_origem: billingLots\[0\]/)
})

test('builder bloqueia recurso incompleto e reenvio automático', () => {
  const builder = read('supabase/functions/_shared/tissResourceRequest.ts')
  const loader = read('supabase/functions/_shared/tissResourceData.ts')
  assert.match(builder, /valor recursado deve ser maior que zero/)
  assert.match(builder, /justificativa do recurso não informada/)
  assert.match(builder, /lote de cobrança original não identificado/)
  assert.match(loader, /já possuem protocolo ou status terminal/)
  assert.match(loader, /parcialmente_deferido/)
})

test('protocolo recebido só é persistido para IDs explícitos do novo fluxo', () => {
  const source = read('supabase/functions/integracao-tiss/index.ts')
  assert.match(source, /if \(!protocol \|\| !resourceIds\.length\) return/)
  assert.match(source, /\.in\('id', resourceIds\)/)
  assert.match(source, /protocolo_persistido:\s*Boolean\(protocol && resourceIds\.length\)/)
  assert.doesNotMatch(source, /\.not\('status', 'in', '\(deferido,indeferido\)'\)/)
})

test('loader aceita vínculo relacional e metadados históricos sem adivinhar protocolo', () => {
  const source = read('supabase/functions/_shared/tissResourceData.ts')
  assert.match(source, /resourceMetadata\?\.numero_guia_origem/)
  assert.match(source, /guide\?\.numero_guia_prestador/)
  assert.match(source, /xmlProcessed\?\.numero_lote/)
  assert.match(source, /conciliation\?\.protocolo/)
  assert.match(source, /Não foi possível identificar o protocolo de glosa original/)
})
