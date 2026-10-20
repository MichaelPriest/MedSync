import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'

const migration = fs.readFileSync(new URL('../supabase/migrations/20261020195955_clinica_agenda_sala_conflitos_transacionais.sql', import.meta.url), 'utf8')
const service = fs.readFileSync(new URL('../src/services/clinicaTissRuntimeService.js', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/clinica/AgendaClinica.jsx', import.meta.url), 'utf8')
const board = fs.readFileSync(new URL('../src/components/clinica/ClinicAgendaBoard.jsx', import.meta.url), 'utf8')

test('conflitos de sala são bloqueados no banco e serializados por sala', () => {
  assert.match(migration, /pg_advisory_xact_lock/)
  assert.match(migration, /a\.sala_id = new\.sala_id/)
  assert.match(migration, /a\.inicio < v_fim/)
  assert.match(migration, /coalesce\(a\.fim, a\.inicio \+ interval '30 minutes'\) > new\.inicio/)
  assert.match(migration, /a\.status <> 'cancelado'/)
  assert.match(migration, /CONFLITO_AGENDA_SALA/)
})

test('agendamento simples, recorrente e encaixe atribuem sala na mesma transação', () => {
  for (const fn of [
    'clinica_criar_agendamento_com_sala',
    'clinica_criar_agendamentos_recorrentes_com_sala',
    'clinica_criar_agendamento_encaixe_com_sala',
  ]) {
    assert.match(migration, new RegExp('function public\\.' + fn))
    assert.match(migration, new RegExp('grant execute on function public\\.' + fn))
  }
  assert.match(migration, /clinica_criar_agendamentos_recorrentes\(/)
  assert.match(migration, /jsonb_array_elements\(coalesce\(v_result->'agendamentos'/)
  assert.match(migration, /set sala_id = p_sala_id/)
})

test('serviço carrega salas da unidade e seleciona RPC de sala conforme o tipo de agendamento', () => {
  assert.match(service, /export async function listarSalasClinica/)
  assert.match(service, /\.from\('clinica_salas'\)/)
  assert.match(service, /clinica_criar_agendamento_com_sala/)
  assert.match(service, /clinica_criar_agendamentos_recorrentes_com_sala/)
  assert.match(service, /clinica_criar_agendamento_encaixe_com_sala/)
  assert.match(service, /CONFLITO_AGENDA_SALA/)
})

test('assistente de agendamento mostra sala e detalhes da agenda exibem a sala atribuída', () => {
  assert.match(page, /Sala \/ consultório/)
  assert.match(page, /value=\{form\.salaId\}/)
  assert.match(page, /listarSalasClinica/)
  assert.match(page, /conflitoSala/)
  assert.match(page, /form\.salaId, profissionais/)
  assert.match(board, /clinica_salas\?\.nome/)
  assert.match(board, /Sala \/ consultório/)
})
