// Concilia o instante timestamptz com o relógio assistencial local.
// O XML TISS não transporta fuso horário em horaInicial/horaFinal.
export const CLINICA_TISS_TIME_ZONE = 'America/Sao_Paulo'

const TIME = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/
const DATE_TIME = /^(\d{4}-\d{2}-\d{2})[T ]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?(?:\.\d+)?(Z|[+-](?:0\d|1\d|2[0-3])(?::?[0-5]\d)?)?$/i

const rawText = (value) => value instanceof Date
  ? value.toISOString()
  : String(value ?? '').trim()

const localParts = (value, timeZone) => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(value)
  const values = Object.fromEntries(
    parts.filter((part) => part.type !== 'literal')
      .map((part) => [part.type, part.value]),
  )
  return {
    date: values.year + '-' + values.month + '-' + values.day,
    time: values.hour + ':' + values.minute + ':' + values.second,
  }
}

export const formatTissClinicalDateTime = (
  value,
  timeZone = CLINICA_TISS_TIME_ZONE,
) => {
  const raw = rawText(value)
  if (!raw) return { date: '', time: '' }
  if (DATE_ONLY.test(raw)) return { date: raw, time: '' }
  const match = raw.match(DATE_TIME)
  if (!match) throw new Error('Data/hora clínica inválida; confira o lançamento do procedimento.')
  const [, date, hour, minute, seconds, suffix] = match
  const clock = hour + ':' + minute + ':' + (seconds || '00')
  // Datas sem offset já são locais. Instantes Z/+HH:MM são convertidos.
  if (!suffix) return { date, time: clock }
  const normalizedOffset = suffix.toUpperCase() === 'Z' ? 'Z'
    : /^[+-]\d{2}$/.test(suffix) ? suffix + ':00'
    : /^[+-]\d{4}$/.test(suffix)
      ? suffix.slice(0, 3) + ':' + suffix.slice(3)
      : suffix
  const instant = new Date(date + 'T' + clock + normalizedOffset)
  if (Number.isNaN(instant.getTime())) {
    throw new Error('Data/hora clínica inválida; confira o fuso da execução.')
  }
  return localParts(instant, timeZone)
}

export const formatTissClinicalEndTime = (
  value,
  timeZone = CLINICA_TISS_TIME_ZONE,
) => {
  const raw = rawText(value)
  if (!raw) return ''
  const clock = raw.match(TIME)
  if (clock) return clock[1] + ':' + clock[2] + ':' + (clock[3] || '00')
  // Também aceita fim_em com timezone completo, além do campo legado HH:MM.
  const parsed = formatTissClinicalDateTime(raw, timeZone)
  if (!parsed.time) throw new Error('Hora final clínica inválida; verifique a execução.')
  return parsed.time
}
