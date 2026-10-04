import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const agenda = fs.readFileSync(new URL('../src/pages/app/clinica/AgendaClinica.jsx', import.meta.url), 'utf8')
const board = fs.readFileSync(new URL('../src/components/clinica/ClinicAgendaBoard.jsx', import.meta.url), 'utf8')
const runtime = fs.readFileSync(new URL('../src/services/clinicaTissRuntimeService.js', import.meta.url), 'utf8')
const migration = fs.readFileSync(new URL('../supabase/migrations/20261004184500_clinica_agenda_encaixe.sql', import.meta.url), 'utf8')

test('encaixe exige motivo e não usa recorrência', () => {
  assert.match(agenda, /Agendar como encaixe/)
  assert.match(agenda, /Motivo do encaixe \*/)
  assert.match(runtime, /Encaixe deve ser criado como agendamento único/)
  assert.match(runtime, /p_encaixe/)
  assert.match(runtime, /p_motivo_encaixe/)
})

test('encaixe ignora somente conflito do profissional e mantém conflito do paciente', () => {
  assert.match(migration, /p_profissional_id is not null and not v_encaixe/)
  assert.match(migration, /a\.paciente_id=p_paciente_id/)
  assert.match(migration, /MOTIVO_ENCAIXE_OBRIGATORIO/)
  assert.match(migration, /clinica_validar_disponibilidade_profissional/)
})

test('quadro identifica e filtra encaixes', () => {
  assert.match(board, /Somente encaixes/)
  assert.match(board, /item\.encaixe/)
  assert.match(board, /Motivo do encaixe/)
})

test('cancelamento registra usuário responsável', () => {
  assert.match(runtime, /cancelado_por = authData\?\.user\?\.id/)
})
