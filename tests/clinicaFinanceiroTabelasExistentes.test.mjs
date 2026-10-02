import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const financeiroService = fs.readFileSync(new URL('../src/services/clinicaFinanceiroService.js', import.meta.url), 'utf8')
const financeiroPage = fs.readFileSync(new URL('../src/pages/app/clinica/FinanceiroClinica.jsx', import.meta.url), 'utf8')
const ciclo = fs.readFileSync(new URL('../src/services/clinicaCicloFinanceiroService.js', import.meta.url), 'utf8')
const migration = fs.readFileSync(new URL('../supabase/migrations/20261002182000_clinica_financeiro_usar_tabelas_existentes.sql', import.meta.url), 'utf8')

test('financeiro da Clínica não lê nem grava tabelas financeiras paralelas', () => {
  assert.doesNotMatch(financeiroService, /from\(['"]clinica_financeiro_titulos['"]\)/)
  assert.doesNotMatch(financeiroService, /from\(['"]clinica_financeiro_movimentos['"]\)/)
  assert.doesNotMatch(financeiroPage, /salvarTituloFinanceiroClinica|registrarMovimentoFinanceiroClinica/)
})

test('financeiro usa o ciclo oficial da Conciliação', () => {
  assert.match(financeiroService, /carregarCicloFinanceiroClinica/)
  assert.match(financeiroPage, /Fonte única de dados/)
  assert.match(financeiroPage, /conciliacoes/)
  assert.match(financeiroPage, /glosas/)
  assert.match(financeiroPage, /recursos/)
})

test('ciclo oficial consulta tabelas existentes', () => {
  assert.match(ciclo, /table: 'conciliacoes'/)
  assert.match(ciclo, /table: 'glosas'/)
  assert.match(ciclo, /table: 'recursos'/)
  assert.match(ciclo, /table: 'guias_tiss'/)
  assert.match(ciclo, /data_competencia/)
  assert.doesNotMatch(ciclo, /protocolo,competencia,status/)
})

test('trigger que criava títulos paralelos é desligado sem apagar histórico', () => {
  assert.match(migration, /drop trigger if exists trg_clinica_financeiro_sync_lote_tiss/)
  assert.match(migration, /LEGADO/)
  assert.doesNotMatch(migration, /drop table|delete from|truncate/i)
})
