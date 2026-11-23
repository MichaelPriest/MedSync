import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  CLINICA_TISS_TIME_ZONE,
  formatTissClinicalDateTime,
  formatTissClinicalEndTime,
} from '../supabase/functions/_shared/clinicaTissDateTime.mjs'

const generator = readFileSync(
  new URL('../supabase/functions/_shared/tissClinicalLotRequest.ts', import.meta.url),
  'utf8',
)

// 21 procedimentos de outubro: apenas códigos, datas e horários, sem dados pessoais.
const rows = [
  ['10000043', '2026-10-02', '08:00', '08:59'],
  ['10000043', '2026-10-02', '09:00', '09:59'],
  ['10000043', '2026-10-07', '10:00', '10:59'],
  ['10000043', '2026-10-09', '08:00', '08:59'],
  ['10000043', '2026-10-09', '09:00', '09:59'],
  ['10000043', '2026-10-14', '10:00', '10:59'],
  ['10000043', '2026-10-16', '08:00', '08:59'],
  ['10000043', '2026-10-16', '09:00', '09:59'],
  ['10000043', '2026-10-21', '10:00', '10:59'],
  ['10000043', '2026-10-26', '10:00', '10:59'],
  ['10000043', '2026-10-28', '10:00', '10:59'],
  ['10000045', '2026-10-16', '07:00', '07:59'],
  ['10000045', '2026-10-21', '08:00', '08:59'],
  ['10000045', '2026-10-28', '08:00', '08:59'],
  ['10000046', '2026-10-02', '10:00', '10:59'],
  ['10000046', '2026-10-07', '09:00', '09:59'],
  ['10000046', '2026-10-09', '10:00', '10:59'],
  ['10000046', '2026-10-14', '09:00', '09:59'],
  ['10000046', '2026-10-16', '10:00', '10:59'],
  ['10000046', '2026-10-21', '09:00', '09:59'],
  ['10000046', '2026-10-28', '09:00', '09:59'],
]

test('converte os 21 horários UTC de origem para São Paulo, sem inverter começo/fim', () => {
  assert.equal(CLINICA_TISS_TIME_ZONE, 'America/Sao_Paulo')
  assert.equal(rows.length, 21)
  assert.deepEqual(rows.reduce((n, row) =>
    ({ ...n, [row[0]]: (n[row[0]] || 0) + 1 }), {}),
    { '10000043': 11, '10000045': 3, '10000046': 7 })
  for (const [tuss, date, start, finish] of rows) {
    const absolute = new Date(date + 'T' + start + ':00-03:00').toISOString()
    const execution = formatTissClinicalDateTime(absolute)
    const final = formatTissClinicalEndTime(finish)
    assert.deepEqual(execution, { date, time: start + ':00' },
      tuss + ' ' + date + ' ' + start)
    assert.equal(final, finish + ':00')
    assert.ok(execution.time < final, tuss + ' ' + date + ' ' + start + '-' + finish)
  }
})

test('não converte duas vezes datas locais sem fuso nem horários HH:MM', () => {
  assert.deepEqual(formatTissClinicalDateTime('2026-10-02 08:00:00'),
    { date: '2026-10-02', time: '08:00:00' })
  assert.equal(formatTissClinicalEndTime('08:59'), '08:59:00')
  assert.equal(formatTissClinicalEndTime('08:59:24'), '08:59:24')
})

test('converte offsets e preserva a data local ao atravessar a meia-noite UTC', () => {
  assert.deepEqual(formatTissClinicalDateTime('2026-10-03T01:30:00Z'),
    { date: '2026-10-02', time: '22:30:00' })
  assert.deepEqual(formatTissClinicalDateTime('2026-10-02 13:00:00+00'),
    { date: '2026-10-02', time: '10:00:00' })
  assert.deepEqual(formatTissClinicalDateTime('2026-10-02T12:00:00+0000'),
    { date: '2026-10-02', time: '09:00:00' })
  assert.deepEqual(formatTissClinicalDateTime('2026-10-02T08:00:00-03:00'),
    { date: '2026-10-02', time: '08:00:00' })
  assert.equal(formatTissClinicalEndTime('2026-10-02T11:59:00Z'), '08:59:00')
})

test('rejeita horas inválidas em vez de gerar XML inconsistente', () => {
  assert.throws(() => formatTissClinicalEndTime('25:70'))
  assert.throws(() => formatTissClinicalDateTime('2026-10-02T99:00:00Z'))
  assert.throws(() => formatTissClinicalEndTime('2026-10-02'))
})

test('gerador TISS aplica a conversão em procedimentos e despesas', () => {
  assert.match(generator, /formatTissClinicalDateTime\(item\?\.data_execucao\)/)
  assert.match(generator, /formatTissClinicalEndTime\(item\?\.metadata\?\.hora_final\)/)
  assert.match(generator, /clinicalTissPeriod\(item, 'procedimento'\)/)
  assert.match(generator, /clinicalTissPeriod\(item, 'despesa'\)/)
  assert.match(generator, /hora final .* anterior ao início/)
  assert.doesNotMatch(generator, /const start = isoTime\(item\?\.data_execucao\)/)
  assert.match(generator, /<tiss:horaInicial>/)
  assert.match(generator, /<tiss:horaFinal>/)
  assert.match(generator, /const hash = md5\(/)
})
