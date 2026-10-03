export const AGENDA_CONFIG_DEFAULTS = Object.freeze({
  agendaHoraInicio: '07:00',
  agendaHoraFim: '20:00',
  agendaIntervaloMinutos: 30,
  duracaoConsultaMinutos: 30,
  duracaoRetornoMinutos: 20,
  duracaoTerapiaMinutos: 50,
  duracaoExameMinutos: 30,
  duracaoProcedimentoMinutos: 30,
})

const asInteger = (value, fallback, min = 1, max = 1440) => {
  const number = Number(value)
  return Number.isInteger(number) && number >= min && number <= max ? number : fallback
}

export function normalizeAgendaConfig(row = null) {
  return {
    agendaHoraInicio: String(row?.agenda_hora_inicio || AGENDA_CONFIG_DEFAULTS.agendaHoraInicio).slice(0, 5),
    agendaHoraFim: String(row?.agenda_hora_fim || AGENDA_CONFIG_DEFAULTS.agendaHoraFim).slice(0, 5),
    agendaIntervaloMinutos: asInteger(row?.agenda_intervalo_minutos, AGENDA_CONFIG_DEFAULTS.agendaIntervaloMinutos, 5, 120),
    duracaoConsultaMinutos: asInteger(row?.duracao_consulta_minutos, AGENDA_CONFIG_DEFAULTS.duracaoConsultaMinutos, 5, 480),
    duracaoRetornoMinutos: asInteger(row?.duracao_retorno_minutos, AGENDA_CONFIG_DEFAULTS.duracaoRetornoMinutos, 5, 480),
    duracaoTerapiaMinutos: asInteger(row?.duracao_terapia_minutos, AGENDA_CONFIG_DEFAULTS.duracaoTerapiaMinutos, 5, 480),
    duracaoExameMinutos: asInteger(row?.duracao_exame_minutos, AGENDA_CONFIG_DEFAULTS.duracaoExameMinutos, 5, 480),
    duracaoProcedimentoMinutos: asInteger(row?.duracao_procedimento_minutos, AGENDA_CONFIG_DEFAULTS.duracaoProcedimentoMinutos, 5, 480),
  }
}

export function resolveAgendaConfigRows(rows = [], unidadeId = null) {
  const globalRow = rows.find((row) => !row.unidade_id) || null
  const unitRow = unidadeId
    ? rows.find((row) => String(row.unidade_id || '') === String(unidadeId)) || null
    : null
  return normalizeAgendaConfig(unitRow || globalRow)
}

export function hhmmToMinutes(value) {
  const match = String(value || '').match(/^(\d{2}):(\d{2})/)
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours > 23 || minutes > 59) return null
  return hours * 60 + minutes
}

export function minutesToHhmm(total) {
  const safe = Math.max(0, Math.min(1439, Number(total) || 0))
  const hours = Math.floor(safe / 60)
  const minutes = safe % 60
  return String(hours).padStart(2, '0') + ':' + String(minutes).padStart(2, '0')
}

export function buildAgendaSlots(start = '07:00', end = '20:00', stepMinutes = 30, durationMinutes = null) {
  const startMinutes = hhmmToMinutes(start)
  const endMinutes = hhmmToMinutes(end)
  const step = asInteger(stepMinutes, 30, 5, 120)
  const duration = asInteger(durationMinutes ?? step, step, 5, 480)
  if (startMinutes === null || endMinutes === null || endMinutes <= startMinutes) return []

  const slots = []
  for (let current = startMinutes; current + duration <= endMinutes && slots.length < 200; current += step) {
    slots.push(minutesToHhmm(current))
  }
  return slots
}

export function durationForType(config, type) {
  const normalized = normalizeAgendaConfig({
    agenda_hora_inicio: config?.agendaHoraInicio,
    agenda_hora_fim: config?.agendaHoraFim,
    agenda_intervalo_minutos: config?.agendaIntervaloMinutos,
    duracao_consulta_minutos: config?.duracaoConsultaMinutos,
    duracao_retorno_minutos: config?.duracaoRetornoMinutos,
    duracao_terapia_minutos: config?.duracaoTerapiaMinutos,
    duracao_exame_minutos: config?.duracaoExameMinutos,
    duracao_procedimento_minutos: config?.duracaoProcedimentoMinutos,
  })
  const map = {
    consulta: normalized.duracaoConsultaMinutos,
    retorno: normalized.duracaoRetornoMinutos,
    terapia: normalized.duracaoTerapiaMinutos,
    exame: normalized.duracaoExameMinutos,
    procedimento: normalized.duracaoProcedimentoMinutos,
  }
  return map[type] || normalized.duracaoConsultaMinutos
}

export function addMinutesToLocalInput(value, minutes) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!match) return ''
  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
    Number(match[4]),
    Number(match[5]),
    0,
    0,
  )
  date.setMinutes(date.getMinutes() + Number(minutes || 0))
  return formatDateKey(date) + 'T' + minutesToHhmm(date.getHours() * 60 + date.getMinutes())
}

export function formatDateKey(date) {
  const value = date instanceof Date ? date : new Date(date)
  if (Number.isNaN(value.getTime())) return ''
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, '0'),
    String(value.getDate()).padStart(2, '0'),
  ].join('-')
}

export function parseDateKey(value) {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match) return new Date(NaN)
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0)
}

export function shiftDateKey(value, days) {
  const date = parseDateKey(value)
  if (Number.isNaN(date.getTime())) return formatDateKey(new Date())
  date.setDate(date.getDate() + Number(days || 0))
  return formatDateKey(date)
}

export function visibleAgendaDays(anchorKey, mode = 'week') {
  const anchor = parseDateKey(anchorKey)
  if (Number.isNaN(anchor.getTime())) return []
  if (mode === 'day') return [anchorKey]

  if (mode === 'month') {
    const first = new Date(anchor.getFullYear(), anchor.getMonth(), 1, 12, 0, 0, 0)
    const jsDay = first.getDay()
    const offset = jsDay === 0 ? -6 : 1 - jsDay
    const monday = new Date(first)
    monday.setDate(first.getDate() + offset)
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(monday)
      date.setDate(monday.getDate() + index)
      return formatDateKey(date)
    })
  }

  const jsDay = anchor.getDay()
  const offset = jsDay === 0 ? -6 : 1 - jsDay
  const monday = new Date(anchor)
  monday.setDate(anchor.getDate() + offset)
  return Array.from({ length: 7 }, (_, index) => {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)
    return formatDateKey(date)
  })
}

export function agendaRangeIso(anchorKey, mode = 'week') {
  const days = visibleAgendaDays(anchorKey, mode)
  if (!days.length) return { inicio: null, fim: null }
  const first = parseDateKey(days[0])
  first.setHours(0, 0, 0, 0)
  const last = parseDateKey(days[days.length - 1])
  last.setDate(last.getDate() + 1)
  last.setHours(0, 0, 0, 0)
  return { inicio: first.toISOString(), fim: last.toISOString() }
}

export function floorSlotLabel(dateLike, agendaStart = '07:00', intervalMinutes = 30) {
  const date = dateLike instanceof Date ? dateLike : new Date(dateLike)
  if (Number.isNaN(date.getTime())) return ''
  const start = hhmmToMinutes(agendaStart) ?? 0
  const interval = asInteger(intervalMinutes, 30, 5, 120)
  const current = date.getHours() * 60 + date.getMinutes()
  const floored = start + Math.floor((current - start) / interval) * interval
  return minutesToHhmm(Math.max(start, floored))
}
