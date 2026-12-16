import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {
  appointmentDurationMinutes,
  buildAgendaDayLayout,
  timelineMetrics,
} from '../src/lib/clinica/agendaBoardLayout.js'

const board = fs.readFileSync(new URL('../src/components/clinica/ClinicAgendaBoard.jsx', import.meta.url), 'utf8')
const page = fs.readFileSync(new URL('../src/pages/app/clinica/AgendaClinica.jsx', import.meta.url), 'utf8')

const localIso = (hour, minute) => {
  const date = new Date(2026, 9, 5, hour, minute, 0, 0)
  return date.toISOString()
}

test('altura da agenda acompanha a duração real do compromisso', () => {
  const metrics = timelineMetrics('07:00', '20:00', 30)
  assert.equal(metrics.slotHeight, 54)

  const layout = buildAgendaDayLayout([
    { id:'30', inicio:localIso(8,0), fim:localIso(8,30) },
    { id:'60', inicio:localIso(9,0), fim:localIso(10,0) },
  ], { startLabel:'07:00', endLabel:'20:00', intervalMinutes:30 })

  const thirty = layout.items.find((entry) => entry.item.id === '30')
  const sixty = layout.items.find((entry) => entry.item.id === '60')
  assert.ok(sixty.height > thirty.height * 1.8)
  assert.equal(appointmentDurationMinutes({ inicio:localIso(9,0), fim:localIso(10,0) }), 60)
})

test('agendamentos sobrepostos são colocados lado a lado', () => {
  const layout = buildAgendaDayLayout([
    { id:'a', inicio:localIso(9,0), fim:localIso(10,0) },
    { id:'b', inicio:localIso(9,30), fim:localIso(10,30) },
  ], { startLabel:'07:00', endLabel:'20:00', intervalMinutes:30 })

  const a = layout.items.find((entry) => entry.item.id === 'a')
  const b = layout.items.find((entry) => entry.item.id === 'b')
  assert.equal(a.columnCount, 2)
  assert.equal(b.columnCount, 2)
  assert.notEqual(a.column, b.column)
})

test('quadro possui filtros avançados e limpeza de filtros', () => {
  assert.match(board, /unitFilter/)
  assert.match(board, /activeFilterCount/)
  assert.match(board, /Limpar filtros/)
  for (const field of ['clinica_pacientes?.nome', 'clinica_pacientes?.cpf', 'clinica_profissionais?.nome', 'convenios?.nome', 'observacao', 'especialidade_atendimento', 'codigo_tuss_previsto']) {
    assert.ok(board.includes('item.' + field), 'Campo não pesquisável: ' + field)
  }
  assert.match(board, /normalizeSearch\(haystack\)\.includes\(term\)/)
})

test('clique no compromisso abre modal rico de detalhes', () => {
  assert.match(board, /Detalhes do agendamento/)
  assert.match(board, /Motivo do cancelamento/)
  assert.match(board, /Confirmar cancelamento/)
  assert.match(board, /selectedAppointment/)
})

test('cancelamento envia motivo para o serviço de agenda', () => {
  assert.match(page, /mudarStatus = async \(id, status, motivoCancelamento = null\)/)
  assert.match(page, /atualizarStatusAgendaClinica\(\{\s*tenantId: tenantAtual\.id,\s*id,\s*status,\s*motivoCancelamento,?\s*\}\)/)
})

test('grade dia e semana usa posicionamento proporcional em vez de cards presos à célula inicial', () => {
  assert.match(board, /buildAgendaDayLayout/)
  assert.match(board, /entry\.top/)
  assert.match(board, /entry\.height/)
  assert.match(board, /entry\.widthPercent/)
  assert.doesNotMatch(board, /appointmentsByCell/)
})
