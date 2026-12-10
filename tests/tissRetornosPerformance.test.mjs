import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const service = readFileSync(new URL('../src/services/tissMensagensService.js', import.meta.url), 'utf8')
const page = readFileSync(new URL('../src/pages/app/RetornosTiss.jsx', import.meta.url), 'utf8')
const index = readFileSync(new URL('../supabase/migrations/20261031005000_tiss_retornos_inbox_read_index.sql', import.meta.url), 'utf8')

test('fila filtra status no PostgreSQL antes da paginação', () => {
  assert.match(service, /query = query\.in\('status_processamento', \['pendente', 'erro'\]\)/)
  assert.match(service, /\.eq\('tenant_id', tenantId\)/)
  assert.match(service, /\.order\('recebido_em', \{ ascending: false \}\)/)
  assert.match(service, /\.order\('id', \{ ascending: false \}\)/)
  assert.match(service, /\.range\(indice \* tamanho, \(indice \+ 1\) \* tamanho - 1\)/)
  assert.match(service, /Math\.min\(100, /)
  assert.match(service, /const registros = modo === 'auditoria' \? rows : rows\.filter\(exigeAcaoHumana\)/)
  assert.match(service, /return comPaginacao \? \{ registros, temProxima: \(data \|\| \[\]\)\.length === tamanho \} : registros/)
})
test('tela mostra falhas e pagina histórico TISS sem varrer tudo no frontend', () => {
  assert.match(page, /setErroConsulta\(error\?\.message/)
  assert.match(page, /role="alert"/)
  assert.match(page, /setPagina\(\(atual\) => atual \+ 1\)/)
  assert.match(page, /Página \{pagina \+ 1\}/)
  assert.match(page, /Busca e filtros aplicam-se à página atual/)
})
test('índice cobre organização e ordenação de recebimento', () => {
  assert.match(index, /CREATE INDEX IF NOT EXISTS tiss_mensagens_recebidas_tenant_recebido_idx/)
  assert.match(index, /\(tenant_id, recebido_em DESC, id DESC\)/)
  assert.doesNotMatch(index, /DELETE FROM|TRUNCATE|DROP TABLE|UPDATE\s+public\./i)
})
