import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

const page = fs.readFileSync(new URL('../src/pages/app/AtualizacaoTiss.jsx', import.meta.url), 'utf8')
const app = fs.readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const sidebar = fs.readFileSync(new URL('../src/components/layout/AppSidebar.jsx', import.meta.url), 'utf8')

test('central TISS oferece as quatro atualizações solicitadas', () => {
  assert.match(page, /Demonstrativo de pagamentos/)
  assert.match(page, /Contas médicas \/ análise de conta/)
  assert.match(page, /Demonstrativo de glosas/)
  assert.match(page, /Status de recurso de glosa/)
})

test('competência de pagamento usa o formato AAAA-MM aceito pelo request TISS', () => {
  assert.match(page, /competencia,/)
  assert.doesNotMatch(page, /competencia: `\$\{competencia\}-01`/)
})

test('central usa operações TISS existentes e não inventa tipo de glosa', () => {
  assert.match(page, /solicitarDemonstrativoPagamento/)
  assert.match(page, /solicitarDemonstrativoAnaliseConta/)
  assert.match(page, /consultarStatusRecurso/)
  assert.doesNotMatch(page, /solicitarDemonstrativoGlosa/)
})

test('central lê somente parâmetros públicos da integração para usuários autorizados', () => {
  assert.match(page, /obterParametros\(convenioId\)/)
  assert.doesNotMatch(page, /obterConfiguracao\(convenioId\)/)
})

test('central está protegida e acessível pela navegação', () => {
  assert.match(app, /integracoes\/tiss\/atualizacao/)
  assert.match(app, /feature="tiss_retornos"/)
  assert.match(sidebar, /Atualização TISS/)
})
