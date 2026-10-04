import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
const read=(p)=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')
const migration=read('supabase/migrations/20261004194500_clinica_agenda_encaixe_cancelamento.sql')
const runtime=read('src/services/clinicaTissRuntimeService.js')
const agenda=read('src/pages/app/clinica/AgendaClinica.jsx')
const board=read('src/components/clinica/ClinicAgendaBoard.jsx')

test('encaixe exige motivo, respeita disponibilidade e mantém conflito do paciente',()=>{
  assert.match(migration,/MOTIVO_ENCAIXE_OBRIGATORIO/)
  assert.match(migration,/clinica_validar_disponibilidade_profissional/)
  assert.match(migration,/CONFLITO_AGENDA_PACIENTE/)
  assert.match(runtime,/clinica_criar_encaixe/)
  assert.match(runtime,/Encaixe não pode ser recorrente/)
})
test('agenda identifica e filtra encaixes',()=>{
  assert.match(agenda,/Novo encaixe/)
  assert.match(agenda,/Motivo do encaixe/)
  assert.match(board,/Somente encaixes/)
  assert.match(board,/onCreateEncaixe/)
})
test('cancelamento exige motivo e registra usuário',()=>{
  assert.match(migration,/cancelado_por uuid/)
  assert.match(migration,/security invoker/i)
  assert.match(migration,/cancelado_por=\(select auth\.uid\(\)\)/)
  assert.match(runtime,/clinica_cancelar_agendamento/)
  assert.match(board,/disabled=\{!cancelReason\.trim\(\)\}/)
})

test('encaixe final usa SECURITY INVOKER e cancelado_por fica indexado',()=>{
  const hardening=read('supabase/migrations/20261004195500_clinica_encaixe_security_invoker.sql')
  assert.match(hardening,/security invoker/i)
  assert.match(hardening,/clinica_agenda_cancelado_por_idx/)
  assert.doesNotMatch(hardening,/security definer/i)
})