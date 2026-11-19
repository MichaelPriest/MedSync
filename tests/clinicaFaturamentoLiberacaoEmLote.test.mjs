import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const faturamento = read('src/pages/app/clinica/FaturamentoClinicaTiss.jsx')
const service = read('src/services/clinicaTissRuntimeService.js')

test('listagem de faturamento seleciona todas as guias liberaveis nos filtros, inclusive fora da primeira pagina', () => {
  assert.match(faturamento, /const guiasLiberaveis = useMemo\(/)
  assert.match(faturamento, /filtradas\.filter\(\(guia\) => \['rascunho', 'pendencia'\]\.includes\(guia\.status\)\)/)
  assert.match(faturamento, /marcarTodasGuiasFiltradas/)
  assert.match(faturamento, /guiasLiberaveis\.map\(\(guia\) => guia\.id\)/)
  assert.match(faturamento, /aria-label="Selecionar todas as guias elegíveis da listagem filtrada"/)
  assert.match(faturamento, /onChange=\{\(evento\) => alternarMarcacaoGuia\(guia, evento\.target\.checked\)\}/)
  assert.match(faturamento, /evento\.stopPropagation\(\)/)
})

test('selecao nao libera guias ocultas ao mudar filtros ou com status nao elegivel', () => {
  assert.match(faturamento, /setGuiasMarcadas\(\(anteriores\) =>/)
  assert.match(faturamento, /anteriores\.filter\(\(id\) => idsLiberaveis\.has\(id\)\)/)
  assert.match(faturamento, /guiasMarcadasAtuais\.length/)
  assert.match(faturamento, /disabled=\{liberandoGuias \|\| !\['rascunho', 'pendencia'\]\.includes\(guia\.status\)\}/)
})

test('liberacao em lote confirma e informa sucesso e falhas individuais', () => {
  assert.match(faturamento, /const liberarGuiasMarcadas = async \(\) =>/)
  assert.match(faturamento, /await clinicConfirm\(/)
  assert.match(faturamento, /await liberarGuiasParaLoteClinica\(/)
  assert.match(faturamento, /onProgress: setProgressoLiberacao/)
  assert.match(faturamento, /resultado\.falhas\.length/)
  assert.match(faturamento, /await carregar\(\)/)
})

test('servico valida cada guia sem transmitir nem alterar registros fora do tenant', () => {
  const start = service.indexOf('export async function liberarGuiasParaLoteClinica(')
  const end = service.indexOf('export function avaliarPendenciasGuia(', start)
  assert.ok(start > 0 && end > start)
  const bulk = service.slice(start, end)
  assert.match(bulk, /avaliarPendenciasGuia\(guia\)/)
  assert.match(bulk, /\.eq\('tenant_id', tenantId\)/)
  assert.match(bulk, /\.eq\('id', guia\.id\)/)
  assert.match(bulk, /\.in\('status', \['rascunho', 'pendencia'\]\)/)
  assert.match(bulk, /\.update\(\{ status: 'pronta_envio'/)
  assert.match(bulk, /falhas\.push\(/)
  assert.doesNotMatch(bulk, /enviarLote|criarLote|gerarXml|fetchTiss/)
})
