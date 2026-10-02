import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Building2, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Plus, XCircle
} from 'lucide-react'
import {
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicPanel,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { ClinicModal, ClinicStepper } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import {
  addMinutesToLocalInput,
  agendaRangeIso,
  buildAgendaSlots,
  durationForType,
  floorSlotLabel,
  formatDateKey,
  parseDateKey,
  resolveAgendaConfigRows,
  shiftDateKey,
  visibleAgendaDays,
} from '../../../lib/clinica/agendaSlots'
import { listarConfiguracoesClinica } from '../../../services/clinicaCadastrosService'
import {
  atualizarStatusAgendaClinica,
  checkinAgendaClinica,
  criarAgendamentoClinica,
  listarAgendaClinica,
  listarBeneficiariosClinica,
  listarPacientesClinica,
  listarProfissionaisClinica,
} from '../../../services/clinicaTissRuntimeService'

const statusTone = {
  agendado: 'sky',
  confirmado: 'emerald',
  presente: 'violet',
  atendido: 'emerald',
  cancelado: 'rose',
  faltou: 'amber',
}

const statusLabel = {
  agendado: 'Agendado',
  confirmado: 'Confirmado',
  presente: 'Check-in',
  atendido: 'Atendido',
  cancelado: 'Cancelado',
  faltou: 'Faltou',
}

const statusCardClass = {
  agendado: 'border-sky-200 bg-sky-50 text-sky-900',
  confirmado: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  presente: 'border-violet-200 bg-violet-50 text-violet-900',
  atendido: 'border-emerald-200 bg-emerald-50/70 text-emerald-900',
  cancelado: 'border-rose-200 bg-rose-50 text-rose-900 opacity-70',
  faltou: 'border-amber-200 bg-amber-50 text-amber-900 opacity-80',
}

const steps = [
  { id: 'paciente', label: 'Paciente', description: 'Identificação e unidade' },
  { id: 'agenda', label: 'Agenda', description: 'Profissional e horário' },
  { id: 'confirmar', label: 'Confirmação', description: 'Revisar agendamento' },
]

const emptyForm = {
  pacienteId: '',
  beneficiarioId: '',
  profissionalId: '',
  unidadeId: '',
  inicio: '',
  fim: '',
  tipo: 'consulta',
  observacao: '',
  recorrencia: 'nenhuma',
  repeticoes: '1',
}

const appointmentTypes = {
  consulta: 'Consulta',
  retorno: 'Retorno',
  terapia: 'Terapia',
  exame: 'Exame',
  procedimento: 'Procedimento',
}

const isoWeekday = (dateKey) => {
  const day = parseDateKey(dateKey).getDay()
  return day === 0 ? 7 : day
}

const hhmm = (dateLike) => new Date(dateLike).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })

const sameLocalDate = (dateLike, dateKey) => formatDateKey(new Date(dateLike)) === dateKey

export default function AgendaClinica() {
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [beneficiarios, setBeneficiarios] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [agenda, setAgenda] = useState([])
  const [configRows, setConfigRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(emptyForm)
  const [novoOpen, setNovoOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [viewMode, setViewMode] = useState('week')
  const [anchorDate, setAnchorDate] = useState(() => formatDateKey(new Date()))
  const [profissionalFiltro, setProfissionalFiltro] = useState('todos')

  const visibleDays = useMemo(() => visibleAgendaDays(anchorDate, viewMode), [anchorDate, viewMode])
  const agendaConfig = useMemo(
    () => resolveAgendaConfigRows(configRows, unidadeAtual?.id || null),
    [configRows, unidadeAtual?.id],
  )
  const slots = useMemo(
    () => buildAgendaSlots(
      agendaConfig.agendaHoraInicio,
      agendaConfig.agendaHoraFim,
      agendaConfig.agendaIntervaloMinutos,
      agendaConfig.agendaIntervaloMinutos,
    ),
    [agendaConfig],
  )

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const range = agendaRangeIso(anchorDate, viewMode)
      const [p, b, pr, a, configs] = await Promise.all([
        listarPacientesClinica({ tenantId: tenantAtual.id }),
        listarBeneficiariosClinica({ tenantId: tenantAtual.id }),
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarAgendaClinica({
          tenantId: tenantAtual.id,
          unidadeId: unidadeAtual?.id || null,
          inicio: range.inicio,
          fim: range.fim,
        }),
        listarConfiguracoesClinica({ tenantId: tenantAtual.id }),
      ])
      setPacientes(p)
      setBeneficiarios(b)
      setProfissionais(pr)
      setAgenda(a)
      setConfigRows(configs)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar agenda.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id, anchorDate, viewMode])

  useEffect(() => { void carregar() }, [carregar])

  const beneficiosPaciente = useMemo(
    () => beneficiarios.filter((item) => item.paciente_id === form.pacienteId),
    [beneficiarios, form.pacienteId],
  )

  const profissionaisDisponiveis = useMemo(() => {
    if (!form.unidadeId) return profissionais
    return profissionais.filter((profissional) => {
      if (!profissional.unidade_id || String(profissional.unidade_id) === String(form.unidadeId)) return true
      return (profissional.clinica_profissional_horarios || []).some((horario) => (
        !horario.unidade_id || String(horario.unidade_id) === String(form.unidadeId)
      ))
    })
  }, [profissionais, form.unidadeId])

  const agendaFiltrada = useMemo(() => {
    if (profissionalFiltro === 'todos') return agenda
    return agenda.filter((item) => String(item.profissional_id || '') === String(profissionalFiltro))
  }, [agenda, profissionalFiltro])

  const stats = useMemo(() => ({
    total: agendaFiltrada.length,
    confirmados: agendaFiltrada.filter((item) => ['confirmado', 'presente', 'atendido'].includes(item.status)).length,
    emFluxo: agendaFiltrada.filter((item) => ['agendado', 'confirmado', 'presente'].includes(item.status)).length,
    concluidos: agendaFiltrada.filter((item) => item.status === 'atendido').length,
    cancelados: agendaFiltrada.filter((item) => ['cancelado', 'faltou'].includes(item.status)).length,
  }), [agendaFiltrada])

  const grouped = useMemo(
    () => [...agendaFiltrada].sort((a, b) => new Date(a.inicio) - new Date(b.inicio)),
    [agendaFiltrada],
  )

  const configForm = useMemo(
    () => resolveAgendaConfigRows(configRows, form.unidadeId || unidadeAtual?.id || null),
    [configRows, form.unidadeId, unidadeAtual?.id],
  )

  const aplicarDuracao = useCallback((inicio, tipo, unidadeId) => {
    if (!inicio) return ''
    const config = resolveAgendaConfigRows(configRows, unidadeId || unidadeAtual?.id || null)
    return addMinutesToLocalInput(inicio, durationForType(config, tipo))
  }, [configRows, unidadeAtual?.id])

  const abrirNovo = useCallback((prefill = {}) => {
    const unidadeId = unidadeAtual?.id || (unidades.length === 1 ? unidades[0].id : '')
    const tipo = prefill.tipo || 'consulta'
    const inicio = prefill.inicio || ''
    setForm({
      ...emptyForm,
      unidadeId,
      profissionalId: prefill.profissionalId || '',
      tipo,
      inicio,
      fim: inicio ? aplicarDuracao(inicio, tipo, unidadeId) : '',
    })
    setStep(0)
    setNovoOpen(true)
  }, [unidadeAtual?.id, unidades, aplicarDuracao])

  const criar = async (event) => {
    event?.preventDefault()
    if (step < 2) {
      setStep((current) => Math.min(2, current + 1))
      return
    }
    if (!form.unidadeId) {
      notify.error('Selecione a unidade do atendimento.')
      return
    }
    try {
      const beneficio = beneficiarios.find((item) => item.id === form.beneficiarioId)
      const resultado = await criarAgendamentoClinica({
        tenantId: tenantAtual.id,
        unidadeId: form.unidadeId,
        payload: { ...form, convenioId: beneficio?.convenio_id || null },
      })
      setNovoOpen(false)
      setForm(emptyForm)
      setStep(0)
      await carregar()
      const quantidade = Number(resultado?.quantidade || 1)
      await clinicSuccess(
        quantidade > 1 ? 'Recorrência criada!' : 'Agendamento realizado!',
        quantidade > 1
          ? String(quantidade) + ' agendamentos foram incluídos sem conflito de horário.'
          : 'O compromisso foi incluído na agenda clínica com sucesso.',
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao agendar.')
    }
  }

  const mudarStatus = async (id, status) => {
    try {
      await atualizarStatusAgendaClinica({ tenantId: tenantAtual.id, id, status })
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao atualizar agenda.')
    }
  }

  const fazerCheckin = async (id) => {
    try {
      const resultado = await checkinAgendaClinica({ tenantId: tenantAtual.id, agendaId: id })
      await carregar()
      await clinicSuccess(
        resultado?.ja_existente ? 'Atendimento já aberto' : 'Check-in realizado!',
        resultado?.codigo_atendimento
          ? 'Atendimento ' + resultado.codigo_atendimento + ' disponível no workspace clínico.'
          : 'O paciente foi marcado como presente e o atendimento está disponível.',
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao realizar check-in.')
    }
  }

  const appointmentsByCell = useMemo(() => {
    const map = new Map()
    for (const item of agendaFiltrada) {
      const day = formatDateKey(new Date(item.inicio))
      const slot = floorSlotLabel(item.inicio, agendaConfig.agendaHoraInicio, agendaConfig.agendaIntervaloMinutos)
      const key = day + '|' + slot
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(item)
    }
    return map
  }, [agendaFiltrada, agendaConfig])

  const availableSlots = useMemo(() => {
    const dayKey = form.inicio ? form.inicio.slice(0, 10) : ''
    if (!form.profissionalId || !dayKey || !form.unidadeId) return []

    const profissional = profissionais.find((item) => String(item.id) === String(form.profissionalId))
    if (!profissional) return []

    const duration = durationForType(configForm, form.tipo)
    const weekday = isoWeekday(dayKey)
    const allActivePeriods = (profissional.clinica_profissional_horarios || [])
      .filter((item) => item.ativo !== false)
    const periods = allActivePeriods
      .filter((item) => Number(item.dia_semana) === weekday)
      .filter((item) => !item.unidade_id || String(item.unidade_id) === String(form.unidadeId))
      .map((item) => ({
        start: String(item.hora_inicio || '').slice(0, 5),
        end: String(item.hora_fim || '').slice(0, 5),
        step: Number(item.intervalo_minutos || configForm.agendaIntervaloMinutos),
      }))

    const activeExceptions = (profissional.clinica_profissional_excecoes_agenda || [])
      .filter((item) => item.ativo !== false)
      .filter((item) => !item.unidade_id || String(item.unidade_id) === String(form.unidadeId))

    const availableExceptionPeriods = activeExceptions
      .filter((item) => item.tipo === 'disponivel')
      .filter((item) => sameLocalDate(item.inicio, dayKey) && sameLocalDate(item.fim, dayKey))
      .map((item) => ({
        start: hhmm(item.inicio),
        end: hhmm(item.fim),
        step: configForm.agendaIntervaloMinutos,
      }))

    const effectivePeriods = [
      ...(allActivePeriods.length ? periods : [{
        start: configForm.agendaHoraInicio,
        end: configForm.agendaHoraFim,
        step: configForm.agendaIntervaloMinutos,
      }]),
      ...availableExceptionPeriods,
    ]

    const candidates = [...new Set(effectivePeriods.flatMap((period) => (
      buildAgendaSlots(period.start, period.end, period.step, duration)
    )))].sort()

    const blockedExceptions = activeExceptions.filter((item) => item.tipo !== 'disponivel')

    return candidates.filter((slot) => {
      const startValue = dayKey + 'T' + slot
      const endValue = addMinutesToLocalInput(startValue, duration)
      const start = new Date(startValue)
      const end = new Date(endValue)

      if (blockedExceptions.some((item) => new Date(item.inicio) < end && new Date(item.fim) > start)) return false

      return !agenda.some((item) => (
        String(item.profissional_id || '') === String(form.profissionalId)
        && !['cancelado', 'faltou'].includes(item.status)
        && new Date(item.inicio) < end
        && new Date(item.fim || item.inicio) > start
      ))
    })
  }, [form.inicio, form.profissionalId, form.unidadeId, form.tipo, profissionais, configForm, agenda])

  const rangeLabel = useMemo(() => {
    if (!visibleDays.length) return ''
    const first = parseDateKey(visibleDays[0])
    const last = parseDateKey(visibleDays[visibleDays.length - 1])
    if (viewMode === 'day') {
      return first.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
    }
    return first.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' }) + ' — ' +
      last.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
  }, [visibleDays, viewMode])

  const navigatePeriod = (direction) => {
    setAnchorDate((current) => shiftDateKey(current, direction * (viewMode === 'week' ? 7 : 1)))
  }

  const selectSlot = (dayKey, slot) => {
    abrirNovo({
      inicio: dayKey + 'T' + slot,
      profissionalId: profissionalFiltro === 'todos' ? '' : profissionalFiltro,
    })
  }

  const onStartChange = (value) => {
    setForm((current) => ({
      ...current,
      inicio: value,
      fim: aplicarDuracao(value, current.tipo, current.unidadeId),
    }))
  }

  const onTypeChange = (tipo) => {
    setForm((current) => ({
      ...current,
      tipo,
      fim: current.inicio ? aplicarDuracao(current.inicio, tipo, current.unidadeId) : '',
    }))
  }

  const onUnitChange = (unidadeId) => {
    setForm((current) => ({
      ...current,
      unidadeId,
      profissionalId: '',
      fim: current.inicio ? aplicarDuracao(current.inicio, current.tipo, unidadeId) : '',
    }))
  }

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Agenda clínica"
        description="Agenda diária e semanal por unidade, profissional e duração configurada para cada tipo de atendimento."
        icon={CalendarDays}
        meta={
          <div className="flex flex-wrap items-center gap-2">
            <ClinicStatusBadge tone="sky">{viewMode === 'week' ? 'Agenda semanal' : 'Agenda diária'}</ClinicStatusBadge>
            <ClinicStatusBadge tone={unidadeAtual?.id ? 'emerald' : 'slate'}>
              {unidadeAtual?.nome || 'Todas as unidades'}
            </ClinicStatusBadge>
          </div>
        }
        actions={
          <button type="button" onClick={() => abrirNovo()} className={clinicPrimaryButtonClass}>
            <Plus className="h-4 w-4" />Novo agendamento
          </button>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Agendamentos" value={stats.total} hint="no período visível" icon={CalendarDays} tone="sky" />
        <ClinicMetricCard label="Confirmados" value={stats.confirmados} hint="confirmados, presentes ou atendidos" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Em fluxo" value={stats.emFluxo} hint="agendados, confirmados ou presentes" icon={Clock3} tone="amber" />
        <ClinicMetricCard label="Cancelados / faltas" value={stats.cancelados} hint="no período visível" icon={XCircle} tone="rose" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <ClinicPanel
          title="Agenda operacional"
          description={rangeLabel}
          icon={Clock3}
        >
          <div className="mb-4 flex flex-col gap-3 border-b border-slate-100 pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => navigatePeriod(-1)} className={clinicSecondaryButtonClass} title="Período anterior">
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setAnchorDate(formatDateKey(new Date()))} className={clinicSecondaryButtonClass}>
                Hoje
              </button>
              <button type="button" onClick={() => navigatePeriod(1)} className={clinicSecondaryButtonClass} title="Próximo período">
                <ChevronRight className="h-4 w-4" />
              </button>
              <input
                type="date"
                className={clinicFieldClass + ' w-auto min-w-[150px]'}
                value={anchorDate}
                onChange={(event) => setAnchorDate(event.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                className={clinicFieldClass + ' min-w-[210px]'}
                value={profissionalFiltro}
                onChange={(event) => setProfissionalFiltro(event.target.value)}
              >
                <option value="todos">Todos os profissionais</option>
                {profissionais.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
              </select>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setViewMode('day')}
                  className={'rounded-lg px-3 py-1.5 text-xs font-semibold transition ' + (viewMode === 'day' ? 'bg-white text-[#0757f2] shadow-sm' : 'text-slate-500')}
                >
                  Dia
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('week')}
                  className={'rounded-lg px-3 py-1.5 text-xs font-semibold transition ' + (viewMode === 'week' ? 'bg-white text-[#0757f2] shadow-sm' : 'text-slate-500')}
                >
                  Semana
                </button>
              </div>
            </div>
          </div>

          <div className="overflow-auto rounded-xl border border-slate-200 bg-white">
            <div
              className={viewMode === 'week' ? 'min-w-[980px]' : 'min-w-[520px]'}
              style={{ display: 'grid', gridTemplateColumns: '76px repeat(' + visibleDays.length + ', minmax(150px, 1fr))' }}
            >
              <div className="sticky left-0 top-0 z-20 border-b border-r border-slate-200 bg-slate-50 p-3 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Hora
              </div>
              {visibleDays.map((dayKey) => {
                const day = parseDateKey(dayKey)
                const today = dayKey === formatDateKey(new Date())
                return (
                  <div key={dayKey} className={'sticky top-0 z-10 border-b border-slate-200 p-3 text-center ' + (today ? 'bg-blue-50' : 'bg-slate-50')}>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      {day.toLocaleDateString('pt-BR', { weekday: 'short' })}
                    </p>
                    <p className={'mt-1 text-sm font-extrabold ' + (today ? 'text-[#0757f2]' : 'text-slate-900')}>
                      {day.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })}
                    </p>
                  </div>
                )
              })}

              {slots.map((slot) => (
                <div key={slot} className="contents">
                  <div className="sticky left-0 z-10 min-h-[72px] border-r border-t border-slate-100 bg-white px-2 py-2 text-right text-[10px] font-bold text-slate-400">
                    {slot}
                  </div>
                  {visibleDays.map((dayKey) => {
                    const key = dayKey + '|' + slot
                    const items = appointmentsByCell.get(key) || []
                    return (
                      <div
                        key={key}
                        role="button"
                        tabIndex={0}
                        onClick={() => selectSlot(dayKey, slot)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') selectSlot(dayKey, slot)
                        }}
                        className="min-h-[72px] cursor-pointer border-t border-slate-100 p-1.5 transition hover:bg-blue-50/50"
                        title="Clique para agendar neste horário"
                      >
                        <div className="space-y-1.5">
                          {items.map((item) => (
                            <div
                              key={item.id}
                              onClick={(event) => event.stopPropagation()}
                              className={'rounded-lg border p-2 shadow-sm ' + (statusCardClass[item.status] || statusCardClass.agendado)}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <span className="text-[10px] font-extrabold">{hhmm(item.inicio)}</span>
                                <span className="text-[9px] font-bold uppercase">{statusLabel[item.status] || item.status}</span>
                              </div>
                              <p className="mt-1 truncate text-[11px] font-bold">{item.clinica_pacientes?.nome || 'Paciente'}</p>
                              <p className="mt-0.5 truncate text-[9px] opacity-75">{item.clinica_profissionais?.nome || 'Profissional'}</p>
                              {!unidadeAtual?.id && item.unidades?.nome && (
                                <p className="mt-1 truncate text-[9px] font-semibold opacity-70">{item.unidades.nome}</p>
                              )}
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

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
            <span>Grade: {agendaConfig.agendaHoraInicio}–{agendaConfig.agendaHoraFim} · {agendaConfig.agendaIntervaloMinutos} min</span>
            <span>Clique em um horário livre para abrir o agendamento já preenchido.</span>
          </div>
        </ClinicPanel>

        <ClinicPanel title="Compromissos do período" description="Ações rápidas sem sair da agenda." icon={CalendarDays}>
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Building2 className="h-4 w-4 text-slate-400" />
                {unidadeAtual?.nome || 'Todas as unidades'}
              </div>
              <p className="mt-1 text-[10px] leading-4 text-slate-400">
                Novos agendamentos sempre ficam vinculados a uma unidade específica.
              </p>
            </div>

            {loading && <p className="py-6 text-center text-xs text-slate-400">Carregando agenda...</p>}
            {!loading && grouped.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 p-5 text-center">
                <CalendarDays className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-xs font-semibold text-slate-600">Nenhum agendamento no período.</p>
              </div>
            )}

            {grouped.slice(0, 12).map((item) => (
              <div key={item.id} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-slate-900">{item.clinica_pacientes?.nome || 'Paciente'}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {new Date(item.inicio).toLocaleDateString('pt-BR')} · {hhmm(item.inicio)}
                    </p>
                  </div>
                  <ClinicStatusBadge tone={statusTone[item.status] || 'slate'}>{statusLabel[item.status] || item.status}</ClinicStatusBadge>
                </div>
                <p className="mt-2 truncate text-[10px] text-slate-500">{item.clinica_profissionais?.nome || 'Profissional não definido'}</p>
                {!unidadeAtual?.id && item.unidades?.nome && <p className="mt-0.5 truncate text-[10px] text-slate-400">{item.unidades.nome}</p>}

                <div className="mt-2 flex flex-wrap gap-1.5">
                  {item.status === 'agendado' && (
                    <button type="button" onClick={() => mudarStatus(item.id, 'confirmado')} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[9px] font-semibold text-emerald-700">Confirmar</button>
                  )}
                  {item.status === 'confirmado' && (
                    <button type="button" onClick={() => fazerCheckin(item.id)} className="rounded-lg border border-violet-200 bg-violet-50 px-2 py-1 text-[9px] font-semibold text-violet-700">Check-in</button>
                  )}
                  {item.status === 'presente' && (
                    <button type="button" onClick={() => mudarStatus(item.id, 'atendido')} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[9px] font-semibold text-emerald-700">Concluir</button>
                  )}
                  {['agendado', 'confirmado'].includes(item.status) && (
                    <button type="button" onClick={() => mudarStatus(item.id, 'faltou')} className="rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-[9px] font-semibold text-amber-700">Faltou</button>
                  )}
                  {['agendado', 'confirmado'].includes(item.status) && (
                    <button type="button" onClick={() => mudarStatus(item.id, 'cancelado')} className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1 text-[9px] font-semibold text-rose-700">Cancelar</button>
                  )}
                </div>
              </div>
            ))}

            <button type="button" onClick={() => abrirNovo()} className={clinicPrimaryButtonClass + ' w-full'}>
              <Plus className="h-4 w-4" />Novo agendamento
            </button>
          </div>
        </ClinicPanel>
      </div>

      <ClinicModal
        open={novoOpen}
        onOpenChange={setNovoOpen}
        title="Novo agendamento"
        description="Cadastre o compromisso em três etapas usando a duração configurada da unidade."
        size="xl"
        footer={
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => step > 0 ? setStep(step - 1) : setNovoOpen(false)} className={clinicSecondaryButtonClass}>
              {step > 0 ? 'Voltar' : 'Cancelar'}
            </button>
            <button type="submit" form="clinic-new-appointment" className={clinicPrimaryButtonClass}>
              {step < 2 ? 'Continuar' : 'Salvar agendamento'}
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <ClinicStepper steps={steps} current={step} onChange={(index) => index < step && setStep(index)} />
          <form id="clinic-new-appointment" onSubmit={criar}>
            {step === 0 && (
              <div className="grid gap-3 md:grid-cols-2">
                <label className="space-y-1">
                  <span className="text-[10px] font-semibold text-slate-500">Unidade *</span>
                  <select
                    required
                    disabled={Boolean(unidadeAtual?.id)}
                    className={clinicFieldClass}
                    value={form.unidadeId}
                    onChange={(event) => onUnitChange(event.target.value)}
                  >
                    <option value="">Selecione a unidade</option>
                    {unidades.filter((item) => item.status !== 'inativo').map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[10px] font-semibold text-slate-500">Paciente *</span>
                  <select required className={clinicFieldClass} value={form.pacienteId} onChange={(event) => setForm({ ...form, pacienteId: event.target.value, beneficiarioId: '' })}>
                    <option value="">Selecione o paciente</option>
                    {pacientes.map((item) => <option key={item.id} value={item.id}>{item.nome}</option>)}
                  </select>
                </label>
                <label className="space-y-1 md:col-span-2">
                  <span className="text-[10px] font-semibold text-slate-500">Convênio / carteira</span>
                  <select className={clinicFieldClass} value={form.beneficiarioId} onChange={(event) => setForm({ ...form, beneficiarioId: event.target.value })}>
                    <option value="">Particular / sem carteira selecionada</option>
                    {beneficiosPaciente.map((item) => <option key={item.id} value={item.id}>{item.convenios?.nome} · {item.numero_carteira}</option>)}
                  </select>
                </label>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-500">Profissional *</span>
                    <select required className={clinicFieldClass} value={form.profissionalId} onChange={(event) => setForm({ ...form, profissionalId: event.target.value })}>
                      <option value="">Selecione o profissional</option>
                      {profissionaisDisponiveis.map((item) => <option key={item.id} value={item.id}>{item.nome} · CBO {item.cbo || 'pendente'}</option>)}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-500">Tipo de atendimento</span>
                    <select className={clinicFieldClass} value={form.tipo} onChange={(event) => onTypeChange(event.target.value)}>
                      {Object.entries(appointmentTypes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-500">Duração configurada</span>
                    <div className="flex h-[42px] items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700">
                      {durationForType(configForm, form.tipo)} minutos
                    </div>
                  </label>

                  <label className="space-y-1 md:col-span-2">
                    <span className="text-[10px] font-semibold text-slate-500">Início *</span>
                    <input required type="datetime-local" className={clinicFieldClass} value={form.inicio} onChange={(event) => onStartChange(event.target.value)} />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-500">Término automático</span>
                    <input readOnly type="datetime-local" className={clinicFieldClass + ' bg-slate-50'} value={form.fim} />
                  </label>

                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-500">Recorrência</span>
                    <select
                      className={clinicFieldClass}
                      value={form.recorrencia}
                      onChange={(event) => setForm({
                        ...form,
                        recorrencia: event.target.value,
                        repeticoes: event.target.value === 'nenhuma' ? '1' : (form.repeticoes === '1' ? '4' : form.repeticoes),
                      })}
                    >
                      <option value="nenhuma">Sem recorrência</option>
                      <option value="semanal">Semanal</option>
                      <option value="quinzenal">Quinzenal</option>
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[10px] font-semibold text-slate-500">Ocorrências</span>
                    <input
                      type="number"
                      min="1"
                      max="52"
                      disabled={form.recorrencia === 'nenhuma'}
                      className={clinicFieldClass}
                      value={form.repeticoes}
                      onChange={(event) => setForm({ ...form, repeticoes: event.target.value })}
                    />
                  </label>

                  <label className="space-y-1 md:col-span-2 xl:col-span-3">
                    <span className="text-[10px] font-semibold text-slate-500">Observação</span>
                    <input className={clinicFieldClass} placeholder="Observação do agendamento" value={form.observacao} onChange={(event) => setForm({ ...form, observacao: event.target.value })} />
                  </label>
                </div>

                {form.profissionalId && form.inicio && (
                  <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">Horários disponíveis</p>
                        <p className="mt-0.5 text-[10px] text-slate-500">Gerados pela escala do profissional, unidade e duração do atendimento.</p>
                      </div>
                      <ClinicStatusBadge tone={availableSlots.length ? 'emerald' : 'amber'}>{availableSlots.length} horários</ClinicStatusBadge>
                    </div>
                    <div className="mt-3 flex max-h-36 flex-wrap gap-2 overflow-auto">
                      {availableSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => onStartChange(form.inicio.slice(0, 10) + 'T' + slot)}
                          className={'rounded-lg border px-3 py-2 text-xs font-bold transition ' + (form.inicio.slice(11, 16) === slot ? 'border-blue-500 bg-[#0757f2] text-white' : 'border-sky-200 bg-white text-sky-700 hover:border-blue-400')}
                        >
                          {slot}
                        </button>
                      ))}
                      {!availableSlots.length && <p className="text-xs text-amber-700">Nenhum horário livre encontrado nessa data. A validação final também é feita no banco.</p>}
                    </div>
                  </div>
                )}
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Paciente e unidade</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{pacientes.find((item) => item.id === form.pacienteId)?.nome || 'Paciente não selecionado'}</p>
                  <p className="mt-1 text-sm text-slate-500">{unidades.find((item) => String(item.id) === String(form.unidadeId))?.nome || 'Unidade não selecionada'}</p>
                  <p className="mt-1 text-xs text-slate-400">{beneficiosPaciente.find((item) => item.id === form.beneficiarioId)?.convenios?.nome || 'Particular / sem convênio selecionado'}</p>
                </div>
                <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-indigo-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-600">Agendamento</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{form.inicio ? new Date(form.inicio).toLocaleString('pt-BR') : 'Data não informada'}</p>
                  <p className="mt-1 text-sm text-slate-500">{profissionais.find((item) => item.id === form.profissionalId)?.nome || 'Profissional não selecionado'} · {appointmentTypes[form.tipo] || form.tipo}</p>
                  <p className="mt-2 text-xs font-semibold text-[#0757f2]">{durationForType(configForm, form.tipo)} minutos · término {form.fim ? hhmm(form.fim) : 'automático'}</p>
                  {form.recorrencia !== 'nenhuma' && (
                    <p className="mt-2 text-xs font-semibold text-[#0757f2]">
                      {form.repeticoes} ocorrências · {form.recorrencia === 'quinzenal' ? 'a cada 14 dias' : 'a cada 7 dias'}
                    </p>
                  )}
                </div>
              </div>
            )}
          </form>
        </div>
      </ClinicModal>
    </ClinicPage>
  )
}
