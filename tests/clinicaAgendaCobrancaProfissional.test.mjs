import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { construirDatasMesmoMes } from '../src/lib/clinica/agendaMultipleDates.js'

const read = (path) => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const migration = read('supabase/migrations/20261119130000_clinica_agenda_cobranca_profissional.sql')
const agenda = read('src/pages/app/clinica/AgendaClinica.jsx')
const profissionais = read('src/pages/app/clinica/ProfissionaisClinica.jsx')
const runtime = read('src/services/clinicaTissRuntimeService.js')

test('monta múltiplas sessões de um único mês no mesmo horário, ordenadas e sem repetição', () => {
  const datas = construirDatasMesmoMes('2026-11-18T09:30', ['2026-11-25', '2026-11-04', '2026-11-25'])
  assert.equal(datas.length, 3)
  const dias = datas.map((iso) => new Date(iso))
  assert.ok(dias.every((data) => data.getHours() === 9 && data.getMinutes() === 30))
  assert.deepEqual(dias.map((d) => d.getDate()), [4, 18, 25])
})

test('rejeita datas de outro mês, inexistentes e sem outra sessão', () => {
  assert.throws(() => construirDatasMesmoMes('2026-11-18T09:30', []), /2 a 31/)
  assert.throws(() => construirDatasMesmoMes('2026-11-18T09:30', ['2026-12-01']), /mesmo mês/)
  assert.throws(() => construirDatasMesmoMes('2026-11-18T09:30', ['2026-11-31']), /inválido/)
})

test('banco valida titularidade dos vínculos, aplica RLS e impõe uma regra ativa por escopo', () => {
  assert.match(migration, /create table if not exists public\.clinica_profissional_codigos_cobranca/)
  assert.match(migration, /PROFISSIONAL_COBRANCA_FORA_DO_TENANT/)
  assert.match(migration, /CONVENIO_COBRANCA_FORA_DO_TENANT/)
  assert.match(migration, /UNIDADE_COBRANCA_FORA_DO_TENANT/)
  assert.match(migration, /clinica_profissional_codigo_ativo_uk/)
  assert.match(migration, /enable row level security/)
  assert.match(migration, /grant select,insert,update,delete/)
})

test('agenda de várias datas usa transação e valida conflitos por sessão', () => {
  assert.match(migration, /function public\.clinica_criar_agendamentos_multiplas_datas/)
  assert.match(migration, /DATAS_DEVEM_SER_DO_MESMO_MES/)
  assert.match(migration, /DATA_AGENDAMENTO_DUPLICADA/)
  assert.match(migration, /public\.clinica_criar_agendamento\(/)
  assert.match(migration, /public\.clinica_criar_agendamento_com_sala\(/)
  assert.match(runtime, /construirDatasMesmoMes\(payload\.inicio, payload\.datasMes\)/)
  assert.match(agenda, /Sessões múltiplas no mesmo mês/)
  assert.match(agenda, /datasSessao\.map/)
})

test('código é mostrado na agenda e apenas sessões atendidas geram procedimento executado sem duplicar', () => {
  assert.match(migration, /trg_clinica_codigo_agenda/)
  assert.match(migration, /new\.status is distinct from 'atendido'/)
  assert.match(migration, /old\.status is not distinct from 'atendido'/)
  assert.match(migration, /clinica_procedimento_agenda_automatica_uk/)
  assert.match(migration, /on conflict do nothing/)
  assert.match(migration, /ATENDIMENTO_JA_FECHADO_REVISAR_FATURAMENTO/)
  assert.match(migration, /clinica_procedimentos_executados/)
  assert.match(agenda, /Procedimento previsto:/)
  assert.match(profissionais, /Códigos de cobrança da agenda/)
  assert.match(runtime, /salvarCodigoCobrancaProfissionalClinica/)
})
