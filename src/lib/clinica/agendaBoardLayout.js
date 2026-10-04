const parseTime = (value) => {
  const match = String(value || '').match(/^(\d{2}):(\d{2})/)
  if (!match) return 0
  return Number(match[1]) * 60 + Number(match[2])
}

const localMinutes = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 0
  return date.getHours() * 60 + date.getMinutes()
}

export function appointmentDurationMinutes(item, fallback = 30) {
  const start = new Date(item?.inicio)
  const end = new Date(item?.fim || item?.inicio)
  const diff = Math.round((end.getTime() - start.getTime()) / 60000)
  return Number.isFinite(diff) && diff > 0 ? diff : Number(fallback || 30)
}

export function timelineMetrics(startLabel, endLabel, intervalMinutes) {
  const startMinutes = parseTime(startLabel)
  const endMinutes = Math.max(startMinutes + Number(intervalMinutes || 30), parseTime(endLabel))
  const pixelsPerMinute = 1.8
  return {
    startMinutes,
    endMinutes,
    intervalMinutes: Number(intervalMinutes || 30),
    pixelsPerMinute,
    height: Math.max(1, endMinutes - startMinutes) * pixelsPerMinute,
    slotHeight: Math.max(24, Number(intervalMinutes || 30) * pixelsPerMinute),
  }
}

export function buildAgendaDayLayout(items = [], {
  startLabel = '07:00',
  endLabel = '20:00',
  intervalMinutes = 30,
} = {}) {
  const metrics = timelineMetrics(startLabel, endLabel, intervalMinutes)
  const normalized = (items || [])
    .map((item) => {
      const start = Math.max(metrics.startMinutes, localMinutes(item?.inicio))
      const duration = appointmentDurationMinutes(item, metrics.intervalMinutes)
      const rawEnd = localMinutes(item?.fim || item?.inicio)
      const end = Math.min(
        metrics.endMinutes,
        rawEnd > start ? rawEnd : start + duration,
      )
      return {
        item,
        start,
        end: Math.max(start + 1, end),
      }
    })
    .filter((entry) => entry.start < metrics.endMinutes && entry.end > metrics.startMinutes)
    .sort((a, b) => a.start - b.start || a.end - b.end)

  const groups = []
  let current = []
  let groupEnd = -Infinity
  for (const entry of normalized) {
    if (!current.length || entry.start < groupEnd) {
      current.push(entry)
      groupEnd = Math.max(groupEnd, entry.end)
    } else {
      groups.push(current)
      current = [entry]
      groupEnd = entry.end
    }
  }
  if (current.length) groups.push(current)

  const result = []
  for (const group of groups) {
    const columns = []
    const assigned = group.map((entry) => {
      let column = columns.findIndex((end) => end <= entry.start)
      if (column < 0) {
        column = columns.length
        columns.push(entry.end)
      } else {
        columns[column] = entry.end
      }
      return { ...entry, column }
    })
    const columnCount = Math.max(1, columns.length)
    for (const entry of assigned) {
      const top = (entry.start - metrics.startMinutes) * metrics.pixelsPerMinute
      const durationMinutes = Math.max(1, entry.end - entry.start)
      const height = Math.max(22, durationMinutes * metrics.pixelsPerMinute - 4)
      result.push({
        item: entry.item,
        top,
        height,
        durationMinutes,
        column: entry.column,
        columnCount,
        leftPercent: (entry.column / columnCount) * 100,
        widthPercent: 100 / columnCount,
      })
    }
  }

  return { ...metrics, items: result }
}

export function timelinePositionForDate(dateLike, startLabel, endLabel) {
  const start = parseTime(startLabel)
  const end = parseTime(endLabel)
  const minute = localMinutes(dateLike)
  if (minute < start || minute > end) return null
  return {
    minute,
    offsetMinutes: minute - start,
    ratio: (minute - start) / Math.max(1, end - start),
  }
}
