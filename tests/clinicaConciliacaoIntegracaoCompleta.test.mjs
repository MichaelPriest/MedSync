import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const page = fs.readFileSync(new URL('../src/pages/app/Conciliacao.jsx', import.meta.url), 'utf8')
const migration = fs.readFileSync(new URL('../supabase/migrations/20261002175500_clinica_conciliacao_integracao_completa.sql', import.meta.url), 'utf8')

test('pré-envios da Clínica aparecem na Conciliação sem virar conciliação financeira', () => {
  assert.match(page, /lotesClinicaAguardando/)
  assert.match(page, /\.eq\('status', 'pronto_envio'\)/)
  assert.match(page, /não entram nos totais de conciliação/)
  assert.doesNotMatch(page, /setConciliacoes\(.*lotesClinicaAguardando/)
})

test('fila diferencia XML pronto e pendente', () => {
  assert.match(page, /xml_gerado_em/)
  assert.match(page, /XML pronto/)
  assert.match(page, /XML pendente/)
  assert.match(page, /Abrir Lotes TISS/)
})

test('conciliação real grava o mesmo id no lote e no título financeiro', () => {
  assert.match(migration, /update public\.clinica_lotes_tiss/)
  assert.match(migration, /'conciliacao_id', v_conc\.id/)
  assert.match(migration, /update public\.clinica_financeiro_titulos/)
  assert.match(migration, /set conciliacao_id = v_conc\.id/)
})

test('ordem dos triggers não perde o vínculo financeiro', () => {
  assert.match(migration, /before insert or update of origem, origem_id, conciliacao_id/)
  assert.match(migration, /c\.metadata->>'clinica_lote_id' = new\.origem_id::text/)
})

test('migração faz backfill das conciliações já originadas na Clínica', () => {
  assert.match(migration, /for r in/)
  assert.match(migration, /perform private\.clinica_vincular_lote_financeiro_conciliacao\(r\.id\)/)
})
