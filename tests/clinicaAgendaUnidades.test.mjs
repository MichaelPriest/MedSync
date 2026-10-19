import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {
  addMinutesToLocalInput,
  buildAgendaSlots,
  durationForType,
  resolveAgendaConfigRows,
  visibleAgendaDays,
} from '../src/lib/clinica/agendaSlots.js'

const agendaPage = fs.readFileSync('src/pages/app/clinica/AgendaClinica.jsx', 'utf8')
const agendaBoard = fs.readFileSync('src/components/clinica/ClinicAgendaBoard.jsx', 'utf8')
const appHeader = fs.readFileSync('src/components/layout/AppHeader.jsx', 'utf8')
const configPage = fs.readFileSync('src/pages/app/clinica/ConfiguracoesClinica.jsx', 'utf8')
const cadastroService = fs.readFileSync('src/services/clinicaCadastrosService.js', 'utf8')
const runtimeService = fs.readFileSync('src/services/clinicaTissRuntimeService.js', 'utf8')
const migration = fs.readFileSync('supabase/migrations/20261001231000_clinica_agenda_unidade_duracao.sql', 'utf8')

test('grade de agenda respeita faixa e intervalo configurados', () => {
  assert.deepEqual(buildAgendaSlots('07:00', '09:00', 30, 30), ['07:00', '07:30', '08:00', '08:30'])
  assert.equal(addMinutesToLocalInput('2026-10-01T08:15', 45), '2026-10-01T09:00')
  assert.equal(visibleAgendaDays('2026-10-01', 'week').length, 7)
  assert.equal(visibleAgendaDays('2026-10-01', 'month').length, 42)
})

test('duracao efetiva prioriza configuracao da unidade e varia por tipo', () => {
  const rows = [
    { unidade_id: null, duracao_consulta_minutos: 30, duracao_terapia_minutos: 50 },
    { unidade_id: 'u1', duracao_consulta_minutos: 40, duracao_terapia_minutos: 60 },
  ]
  const config = resolveAgendaConfigRows(rows, 'u1')
  assert.equal(durationForType(config, 'consulta'), 40)
  assert.equal(durationForType(config, 'terapia'), 60)
})

test('agenda visual usa unidade corporativa, visoes operacionais e slots clicaveis', () => {
  assert.match(agendaPage, /ClinicAgendaBoard/)
  assert.match(agendaPage, /Horários disponíveis/)
  assert.match(agendaPage, /unidadeId/)
  assert.match(agendaBoard, /Lista/)
  assert.match(agendaBoard, /Dia/)
  assert.match(agendaBoard, /Semana/)
  assert.match(agendaBoard, /Mês/)
  assert.match(agendaBoard, /Pacientes \(todos\)/)
  assert.match(agendaBoard, /Serviços \/ tipos \(todos\)/)
  assert.match(agendaBoard, /Profissional \(todos\)/)
  assert.match(agendaBoard, /Operadoras \/ convênios \(todos\)/)
  assert.match(agendaBoard, /Status \(todos\)/)
  assert.match(agendaBoard, /Clique para agendar neste horário/)
  assert.match(runtimeService, /unidades\(nome\)/)
  assert.match(runtimeService, /\.gte\('inicio', inicio\)/)
  assert.match(runtimeService, /\.lt\('inicio', fim\)/)
})

test('topbar da clinica exibe e troca unidade sem recarregar a rota clinica', () => {
  assert.match(appHeader, /\{unidades\.length > 0 && \(/)
  assert.match(appHeader, />Unidade<\/span>/)
  assert.match(appHeader, /if \(!isClinicRoute\) window\.location\.reload\(\)/)
  assert.match(appHeader, /unidadeAtual\?\.nome \|\| 'Todas as Unidades'/)
})

test('configuracao persiste faixa da agenda e duracoes por atendimento', () => {
  assert.match(configPage, /Agenda e duração dos atendimentos/)
  assert.match(configPage, /duracaoConsultaMinutos/)
  assert.match(configPage, /duracaoTerapiaMinutos/)
  assert.match(cadastroService, /agenda_hora_inicio/)
  assert.match(cadastroService, /duracao_consulta_minutos/)
  assert.match(cadastroService, /listarConfiguracoesClinica/)
})

test('banco exige unidade e calcula duracao quando fim nao e informado', () => {
  assert.match(migration, /UNIDADE_AGENDAMENTO_OBRIGATORIA/)
  assert.match(migration, /duracao_consulta_minutos/)
  assert.match(migration, /make_interval\(mins => v_duracao_minutos\)/)
  assert.match(migration, /clinica_validar_disponibilidade_profissional/)
  assert.match(migration, /CONFLITO_AGENDA_PROFISSIONAL/)
})
