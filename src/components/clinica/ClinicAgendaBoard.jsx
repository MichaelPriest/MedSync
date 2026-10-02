import { useMemo, useState } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Clock3,
  Plus,
  Search,
  UserRound,
} from 'lucide-react'
import {
  buildAgendaSlots,
  floorSlotLabel,
  formatDateKey,
  parseDateKey,
  shiftDateKey,
  visibleAgendaDays,
} from '../../lib/clinica/agendaSlots'

const statusLabel = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  presente: 'Check-in',
  atendido: 'Concluído',
  cancelado: 'Cancelado',
  faltou: 'Faltou',
}

const statusPillClass = {
  agendado: 'bg-blue-500 text-white',
  confirmado: 'bg-indigo-600 text-white',
  presente: 'bg-violet-600 text-white',
  atendido: 'bg-emerald-600 text-white',
  cancelado: 'bg-rose-500 text-white',
  faltou: 'bg-amber-500 text-white',
}

const appointmentTypeLabel = {
  consulta: 'Consulta',
  retorno: 'Retorno',
  terapia: 'Terapia',
  exame: 'Exame',
  procedimento: 'Procedimento',
}

const statusOrder = ['agendado', 'confirmado', 'presente', 'atendido', 'faltou', 'cancelado']

const hhmm = (dateLike) => new Date(dateLike).toLocaleTimeString('pt-BR', {
  hour: '2-digit',
  minute: '2-digit',
})

const capitalize = (value) => {
  const text = String(value || '')
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : ''
}

const shiftMonthKey = (value, amount) => {
  const date = parseDateKey(value)
  if (Number.isNaN(date.getTime())) return formatDateKey(new Date())
  const day = Math.min(date.getDate(), 28)
  date.setDate(1)
  date.setMonth(date.getMonth() + amount)
  date.setDate(day)
  return formatDateKey(date)
}

const isSameMonth = (dayKey, anchorDate) => {
  const day = parseDateKey(dayKey)
  const anchor = parseDateKey(anchorDate)
  return day.getMonth() === anchor.getMonth() && day.getFullYear() === anchor.getFullYear()
}

function StatusPill({ status }) {
  return (
    <span className={'inline-flex shrink-0 items-center rounded-full px-2 py-1 text-[9px] font-extrabold leading-none shadow-sm ' + (statusPillClass[status] || 'bg-slate-500 text-white')}>
      {statusLabel[status] || status || 'Agendado'}
    </span>
  )
}

function AppointmentCard({ item, compact = false, selected = false, onSelect, onStatus, onCheckin }) {
  const canConfirm = item.status === 'agendado'
  const canCheckin = item.status === 'confirmado'
  const canConclude = item.status === 'presente'
  const canMiss = ['agendado', 'confirmado'].includes(item.status)
  const canCancel = ['agendado', 'confirmado'].includes(item.status)

  return (
    <div
      className={'group overflow-hidden rounded-xl border transition duration-200 ' + (selected
        ? 'border-blue-400 bg-white shadow-lg ring-2 ring-blue-100'
        : 'border-slate-200 bg-white shadow-[0_2px_8px_rgba(15,23,42,0.035)] hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md')}
    >
      <button
        type="button"
        className={'w-full text-left ' + (compact ? 'px-2.5 py-2' : 'px-3 py-2.5')}
        onClick={() => onSelect?.(item)}
      >
        <div className="flex items-center justify-between gap-2 border-l-2 border-blue-400 pl-2">
          <span className={'min-w-0 truncate font-extrabold text-slate-800 ' + (compact ? 'text-[10px]' : 'text-[11px]')}>
            {item.clinica_pacientes?.nome || 'Paciente'}
          </span>
          <StatusPill status={item.status} />
        </div>
        {!compact && (
          <div className="mt-1 flex items-center justify-between gap-2 text-[9px] text-slate-500">
            <span className="truncate">{hhmm(item.inicio)} · {appointmentTypeLabel[item.tipo] || capitalize(item.tipo)}</span>
            <span className="truncate">{item.clinica_profissionais?.nome || 'Sem profissional'}</span>
          </div>
        )}
      </button>

      {selected && !compact && (
        <div className="flex flex-wrap gap-1 border-t border-slate-200 bg-white/90 px-2 py-1.5">
          {canConfirm && (
            <button type="button" onClick={() => onStatus?.(item.id, 'confirmado')} className="rounded-md bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-700">
              Confirmar
            </button>
          )}
          {canCheckin && (
            <button type="button" onClick={() => onCheckin?.(item.id)} className="rounded-md bg-violet-50 px-2 py-1 text-[9px] font-bold text-violet-700">
              Check-in
            </button>
          )}
          {canConclude && (
            <button type="button" onClick={() => onStatus?.(item.id, 'atendido')} className="rounded-md bg-lime-50 px-2 py-1 text-[9px] font-bold text-lime-700">
              Concluir
            </button>
          )}
          {canMiss && (
            <button type="button" onClick={() => onStatus?.(item.id, 'faltou')} className="rounded-md bg-amber-50 px-2 py-1 text-[9px] font-bold text-amber-700">
              Faltou
            </button>
          )}
          {canCancel && (
            <button type="button" onClick={() => onStatus?.(item.id, 'cancelado')} className="rounded-md bg-rose-50 px-2 py-1 text-[9px] font-bold text-rose-700">
              Cancelar
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default function ClinicAgendaBoard({
  agenda = [],
  pacientes = [],
  profissionais = [],
  unidadeAtual = null,
  agendaConfig,
  loading = false,
  anchorDate,
  setAnchorDate,
  viewMode,
  setViewMode,
  onCreate,
  onCreateAt,
  onStatus,
  onCheckin,
}) {
  const [patientFilter, setPatientFilter] = useState('todos')
  const [typeFilter, setTypeFilter] = useState('todos')
  const [professionalFilter, setProfessionalFilter] = useState('todos')
  const [convenioFilter, setConvenioFilter] = useState('todos')
  const [statusFilter, setStatusFilter] = useState('todos')
  const [search, setSearch] = useState('')
  const [selectedId, setSelectedId] = useState(null)

  const visibleDays = useMemo(() => visibleAgendaDays(anchorDate, viewMode), [anchorDate, viewMode])
  const slots = useMemo(
    () => buildAgendaSlots(
      agendaConfig.agendaHoraInicio,
      agendaConfig.agendaHoraFim,
      agendaConfig.agendaIntervaloMinutos,
      agendaConfig.agendaIntervaloMinutos,
    ),
    [agendaConfig],
  )

  const convenioOptions = useMemo(() => {
    const map = new Map()
    for (const item of agenda) {
      if (item.convenio_id && item.convenios?.nome) map.set(String(item.convenio_id), item.convenios.nome)
    }
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1], 'pt-BR'))
  }, [agenda])

  const filteredAgenda = useMemo(() => {
    const term = search.trim().toLocaleLowerCase('pt-BR')
    return agenda.filter((item) => {
      if (patientFilter !== 'todos' && String(item.paciente_id || '') !== patientFilter) return false
      if (typeFilter !== 'todos' && String(item.tipo || '') !== typeFilter) return false
      if (professionalFilter !== 'todos' && String(item.profissional_id || '') !== professionalFilter) return false
      if (convenioFilter !== 'todos' && String(item.convenio_id || '') !== convenioFilter) return false
      if (statusFilter !== 'todos' && String(item.status || '') !== statusFilter) return false
      if (!term) return true

      const haystack = [
        item.clinica_pacientes?.nome,
        item.clinica_pacientes?.cpf,
        item.clinica_profissionais?.nome,
        item.convenios?.nome,
        item.unidades?.nome,
        appointmentTypeLabel[item.tipo],
        statusLabel[item.status],
      ].filter(Boolean).join(' ').toLocaleLowerCase('pt-BR')

      return haystack.includes(term)
    })
  }, [agenda, patientFilter, typeFilter, professionalFilter, convenioFilter, statusFilter, search])

  const appointmentsByCell = useMemo(() => {
    const map = new Map()
    for (const item of filteredAgenda) {
      const day = formatDateKey(new Date(item.inicio))
      const slot = floorSlotLabel(item.inicio, agendaConfig.agendaHoraInicio, agendaConfig.agendaIntervaloMinutos)
      const key = day + '|' + slot
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(item)
    }
    for (const items of map.values()) items.sort((a, b) => new Date(a.inicio) - new Date(b.inicio))
    return map
  }, [filteredAgenda, agendaConfig])

  const appointmentsByDay = useMemo(() => {
    const map = new Map()
    for (const item of filteredAgenda) {
      const day = formatDateKey(new Date(item.inicio))
      if (!map.has(day)) map.set(day, [])
      map.get(day).push(item)
    }
    for (const items of map.values()) items.sort((a, b) => new Date(a.inicio) - new Date(b.inicio))
    return map
  }, [filteredAgenda])

  const rangeTitle = useMemo(() => {
    const anchor = parseDateKey(anchorDate)
    if (Number.isNaN(anchor.getTime())) return ''
    if (viewMode === 'day') {
      return capitalize(anchor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))
    }
    if (viewMode === 'month') {
      return capitalize(anchor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))
    }
    return capitalize(anchor.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }))
  }, [anchorDate, viewMode])

  const rangeSubtitle = useMemo(() => {
    if (!visibleDays.length) return ''
    if (viewMode === 'month') return 'Visão mensal'
    if (viewMode === 'day') {
      const day = parseDateKey(visibleDays[0])
      return capitalize(day.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' }))
    }
    const first = parseDateKey(visibleDays[0])
    const last = parseDateKey(visibleDays[visibleDays.length - 1])
    return first.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) + ' - ' +
      last.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' })
  }, [visibleDays, viewMode])

  const navigatePeriod = (direction) => {
    if (viewMode === 'month') {
      setAnchorDate(shiftMonthKey(anchorDate, direction))
      return
    }
    const amount = viewMode === 'day' ? 1 : 7
    setAnchorDate(shiftDateKey(anchorDate, direction * amount))
  }

  const onSlotClick = (dayKey, slot) => {
    onCreateAt?.(
      dayKey,
      slot,
      professionalFilter === 'todos' ? '' : professionalFilter,
    )
  }

  const isCurrentSlot = (dayKey, slot) => {
    const now = new Date()
    if (dayKey !== formatDateKey(now)) return false
    const [hour, minute] = slot.split(':').map(Number)
    const slotStart = hour * 60 + minute
    const nowMinutes = now.getHours() * 60 + now.getMinutes()
    return nowMinutes >= slotStart && nowMinutes < slotStart + Number(agendaConfig.agendaIntervaloMinutos || 30)
  }

  const filteredPatients = useMemo(() => {
    return [...pacientes].sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'))
  }, [pacientes])

  const filteredProfessionals = useMemo(() => {
    return [...profissionais].sort((a, b) => String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'))
  }, [profissionais])

  return (
    <section className="overflow-hidden rounded-3xl border border-slate-200/80 bg-white shadow-[0_12px_36px_rgba(15,23,42,0.06)]">
      <div className="border-b border-slate-200 bg-gradient-to-r from-white via-white to-blue-50/40 px-4 py-4 lg:px-5">
        <div className="grid gap-4 xl:grid-cols-[1fr_auto_1fr] xl:items-center">
          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1 justify-self-start">
            {[
              ['list', 'Lista'],
              ['day', 'Dia'],
              ['week', 'Semana'],
              ['month', 'Mês'],
            ].map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setViewMode(value)}
                className={'rounded-lg px-3 py-2 text-xs font-bold transition ' + (viewMode === value
                  ? 'bg-white text-blue-700 shadow-sm ring-1 ring-slate-200'
                  : 'text-slate-500 hover:bg-white/70 hover:text-slate-700')}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-center gap-2">
            <button type="button" onClick={() => navigatePeriod(-1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700" aria-label="Período anterior">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button type="button" onClick={() => setAnchorDate(formatDateKey(new Date()))} className="min-w-[190px] rounded-xl px-3 py-1.5 text-center transition hover:bg-slate-50">
              <span className="block text-sm font-extrabold text-indigo-950">{rangeTitle}</span>
              <span className="mt-0.5 block text-[10px] font-semibold text-slate-400">{rangeSubtitle}</span>
            </button>
            <button type="button" onClick={() => navigatePeriod(1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700" aria-label="Próximo período">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => onCreate?.()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-[#0757f2] to-[#356df3] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(7,87,242,0.18)] transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <Plus className="h-4 w-4" />
              Novo Agendamento
            </button>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-semibold text-slate-500">
          <span className="font-bold text-indigo-950">Legenda:</span>
          {statusOrder.map((status) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span className={'h-2.5 w-2.5 rounded-full ' + (statusPillClass[status] || 'bg-slate-500')} />
              {statusLabel[status]}
            </span>
          ))}
          <span className="ml-auto inline-flex items-center gap-1.5 text-slate-400">
            <CircleDot className="h-3.5 w-3.5 text-blue-500" />
            {unidadeAtual?.nome || 'Todas as unidades'}
          </span>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <label className="relative">
            <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select value={patientFilter} onChange={(event) => setPatientFilter(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-semibold text-slate-600 outline-none transition focus:border-blue-400 focus:bg-white">
              <option value="todos">Pacientes (todos)</option>
              {filteredPatients.map((item) => <option key={item.id} value={String(item.id)}>{item.nome}</option>)}
            </select>
          </label>

          <label className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-semibold text-slate-600 outline-none transition focus:border-blue-400 focus:bg-white">
              <option value="todos">Serviços / tipos (todos)</option>
              {Object.entries(appointmentTypeLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>

          <label className="relative">
            <UserRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select value={professionalFilter} onChange={(event) => setProfessionalFilter(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-semibold text-slate-600 outline-none transition focus:border-blue-400 focus:bg-white">
              <option value="todos">Profissional (todos)</option>
              {filteredProfessionals.map((item) => <option key={item.id} value={String(item.id)}>{item.nome}</option>)}
            </select>
          </label>

          <label className="relative">
            <CheckCircle2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select value={convenioFilter} onChange={(event) => setConvenioFilter(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-semibold text-slate-600 outline-none transition focus:border-blue-400 focus:bg-white">
              <option value="todos">Operadoras / convênios (todos)</option>
              {convenioOptions.map(([id, nome]) => <option key={id} value={id}>{nome}</option>)}
            </select>
          </label>

          <label className="relative">
            <Clock3 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-semibold text-slate-600 outline-none transition focus:border-blue-400 focus:bg-white">
              <option value="todos">Status (todos)</option>
              {statusOrder.map((status) => <option key={status} value={status}>{statusLabel[status]}</option>)}
            </select>
          </label>

          <label className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar na agenda"
              className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs font-semibold text-slate-600 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:bg-white"
            />
          </label>
        </div>
      </div>

      {loading ? (
        <div className="flex min-h-[360px] items-center justify-center text-sm font-semibold text-slate-400">
          Carregando agenda...
        </div>
      ) : viewMode === 'month' ? (
        <div className="overflow-auto">
          <div className="min-w-[980px]">
            <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50">
              {['SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB', 'DOM'].map((label) => (
                <div key={label} className="border-r border-slate-200 px-3 py-2 text-center text-[10px] font-extrabold tracking-wider text-indigo-950 last:border-r-0">
                  {label}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {visibleDays.map((dayKey) => {
                const day = parseDateKey(dayKey)
                const items = appointmentsByDay.get(dayKey) || []
                const currentMonth = isSameMonth(dayKey, anchorDate)
                const today = dayKey === formatDateKey(new Date())
                return (
                  <div key={dayKey} className={'min-h-[138px] border-b border-r border-slate-200 p-2 last:border-r-0 ' + (currentMonth ? 'bg-white' : 'bg-slate-50/70')}>
                    <button type="button" onClick={() => { setAnchorDate(dayKey); setViewMode('day') }} className={'mb-2 flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ' + (today ? 'bg-blue-500 text-white' : currentMonth ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-400')}>
                      {day.getDate()}
                    </button>
                    <div className="space-y-1">
                      {items.slice(0, 4).map((item) => (
                        <AppointmentCard
                          key={item.id}
                          item={item}
                          compact
                          selected={selectedId === item.id}
                          onSelect={(selected) => setSelectedId(selectedId === selected.id ? null : selected.id)}
                        />
                      ))}
                      {items.length > 4 && <p className="px-1 text-[9px] font-bold text-blue-600">+ {items.length - 4} agendamento(s)</p>}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ) : viewMode === 'list' ? (
        <div className="divide-y divide-slate-100">
          {visibleDays.map((dayKey) => {
            const day = parseDateKey(dayKey)
            const items = appointmentsByDay.get(dayKey) || []
            return (
              <div key={dayKey} className="grid gap-3 px-4 py-4 lg:grid-cols-[180px_minmax(0,1fr)] lg:px-5">
                <div>
                  <p className="text-xs font-extrabold uppercase tracking-wider text-indigo-950">
                    {capitalize(day.toLocaleDateString('pt-BR', { weekday: 'long' }))}
                  </p>
                  <p className="mt-1 text-[11px] font-semibold text-slate-400">{day.toLocaleDateString('pt-BR')}</p>
                </div>
                <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
                  {items.map((item) => (
                    <AppointmentCard
                      key={item.id}
                      item={item}
                      selected={selectedId === item.id}
                      onSelect={(selected) => setSelectedId(selectedId === selected.id ? null : selected.id)}
                      onStatus={onStatus}
                      onCheckin={onCheckin}
                    />
                  ))}
                  {!items.length && <div className="rounded-lg border border-dashed border-slate-200 px-4 py-4 text-xs font-semibold text-slate-400">Nenhum agendamento.</div>}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="overflow-auto">
          <div
            className={viewMode === 'week' ? 'min-w-[1180px]' : 'min-w-[620px]'}
            style={{ display: 'grid', gridTemplateColumns: '76px repeat(' + visibleDays.length + ', minmax(170px, 1fr))' }}
          >
            <div className="sticky left-0 top-0 z-30 border-b border-r border-slate-200 bg-white p-3 text-center text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Hora
            </div>
            {visibleDays.map((dayKey) => {
              const day = parseDateKey(dayKey)
              const today = dayKey === formatDateKey(new Date())
              return (
                <div key={dayKey} className={'sticky top-0 z-20 border-b border-r border-slate-200 px-3 py-2.5 text-center ' + (today ? 'bg-cyan-50' : 'bg-white')}>
                  <div className="flex items-center justify-center gap-2">
                    <span className={'text-sm font-extrabold ' + (today ? 'text-cyan-700' : 'text-indigo-950')}>{day.getDate()}</span>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      {day.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')}
                    </span>
                  </div>
                </div>
              )
            })}

            {slots.map((slot) => (
              <div key={slot} className="contents">
                <div className="sticky left-0 z-10 min-h-[86px] border-r border-t border-slate-200 bg-white px-3 py-3 text-right text-[11px] font-bold text-indigo-950">
                  {slot}
                </div>
                {visibleDays.map((dayKey) => {
                  const key = dayKey + '|' + slot
                  const items = appointmentsByCell.get(key) || []
                  const current = isCurrentSlot(dayKey, slot)
                  return (
                    <div
                      key={key}
                      role="button"
                      tabIndex={0}
                      onClick={() => onSlotClick(dayKey, slot)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') onSlotClick(dayKey, slot)
                      }}
                      className="relative min-h-[86px] cursor-pointer border-r border-t border-slate-200 bg-white p-1.5 transition hover:bg-cyan-50/40"
                      title="Clique para agendar neste horário"
                    >
                      {current && (
                        <div className="pointer-events-none absolute left-0 right-0 top-0 z-10 flex -translate-y-1/2 items-center">
                          <span className="h-2 w-2 -translate-x-1 rounded-full bg-rose-500" />
                          <span className="h-px flex-1 bg-rose-400" />
                        </div>
                      )}
                      <div className={'grid gap-1.5 ' + (items.length > 1 ? '2xl:grid-cols-2' : '')}>
                        {items.map((item) => (
                          <div key={item.id} onClick={(event) => event.stopPropagation()}>
                            <AppointmentCard
                              item={item}
                              selected={selectedId === item.id}
                              onSelect={(selected) => setSelectedId(selectedId === selected.id ? null : selected.id)}
                              onStatus={onStatus}
                              onCheckin={onCheckin}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/60 px-4 py-2.5 text-[10px] font-semibold text-slate-400 lg:px-5">
        <span>{filteredAgenda.length} agendamento(s) no período · Grade {agendaConfig.agendaHoraInicio}–{agendaConfig.agendaHoraFim} · {agendaConfig.agendaIntervaloMinutos} min</span>
        <span className="inline-flex items-center gap-1.5">
          {viewMode === 'week' || viewMode === 'day'
            ? 'Clique em um horário livre para criar o agendamento.'
            : 'Clique em um agendamento para ver as ações disponíveis.'}
        </span>
      </div>
    </section>
  )
}
