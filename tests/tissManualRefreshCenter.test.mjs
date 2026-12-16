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
  assert.match(page, /obterParametros\(convenioId, unidadeId \|\| null\)/)
  assert.doesNotMatch(page, /obterConfiguracao\(/)
})

test('central está protegida e acessível pela navegação', () => {
  assert.match(app, /integracoes\/tiss\/atualizacao/)
  assert.match(app, /feature="tiss_retornos"/)
  assert.match(sidebar, /Atualização TISS/)
})

test('consultas manuais preservam o escopo da unidade selecionada', () => {
  assert.match(page, /unidadeId: unidadeId \|\| conciliacaoAtual\?\.unidade_id \|\| null/)
  assert.match(page, /consultarStatusRecurso\(convenioId, numero, conciliacaoId \|\| null, unidadeId/)
  assert.match(page, /searchParams\.get\('unidade'\)/)
})

test('pausa automática é confirmada, administrativa e limitada à configuração existente', () => {
  const automation = fs.readFileSync(new URL('../src/pages/app/AutomacaoTiss.jsx', import.meta.url), 'utf8')
  const edge = fs.readFileSync(new URL('../supabase/functions/integracao-tiss/index.ts', import.meta.url), 'utf8')
  const handler = edge.split("if (action === 'pausar_automacao_tiss')")[1]?.split("if (action === 'salvar_configuracao')")[0] || ''
  assert.match(automation, /swalConfirm/)
  assert.match(automation, /pausarAutomacao\(item.convenio_id, item.unidade_id\)/)
  assert.match(handler, /requireRole\(profile, ADMIN_ROLES\)/)
  assert.match(handler, /confirmar_pausa !== true/)
  assert.match(handler, /scopedStoredConfig\(admin, profile.tenant_id, convenioId, unidadeId\)/)
  assert.match(handler, /sincronizacao_automatica: false/)
  assert.match(handler, /eq\('tenant_id', profile.tenant_id\)\.eq\('unidade_id', unidadeId\)/)
  assert.doesNotMatch(handler, /fetchTiss\(|fetch\(/)
})
