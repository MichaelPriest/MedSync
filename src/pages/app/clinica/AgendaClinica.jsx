import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, CheckCircle2, Clock3, UserRound } from 'lucide-react'
import {
  ClinicCombobox,
  ClinicFormField,
  ClinicFormGrid,
  ClinicFormHint,
  ClinicFormSection,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import ClinicAgendaBoard from '../../../components/clinica/ClinicAgendaBoard'
import { ClinicModal, ClinicStepper } from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import {
  addMinutesToLocalInput,
  agendaRangeIso,
  durationForType,
  formatDateKey,
  parseDateKey,
  resolveAgendaConfigRows,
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
  listarSalasClinica,
} from '../../../services/clinicaTissRuntimeService'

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
  salaId: '',
  inicio: '',
  fim: '',
  tipo: 'consulta',
  observacao: '',
  recorrencia: 'nenhuma',
  repeticoes: '1',
  encaixe: false,
  motivoEncaixe: '',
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

function buildAgendaSlots(start, end, step, duration) {
  const toMinutes = (value) => {
    const [hours, minutes] = String(value || '').split(':').map(Number);
    return (hours || 0) * 60 + (minutes || 0);
  };
  const startMinutes = toMinutes(start);
  const endMinutes = toMinutes(end);
  const interval = Number(step);
  const slotDuration = Number(duration);
  if (!Number.isFinite(interval) || interval <= 0 || endMinutes <= startMinutes) return [];
  const slots = [];
  for (let minute = startMinutes; minute + slotDuration <= endMinutes; minute += interval) {
    slots.push(`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`);
  }
  return slots;
}

export default function AgendaClinica() {
  const { tenantAtual, unidadeAtual, unidades } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [beneficiarios, setBeneficiarios] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [salas, setSalas] = useState([])
  const [agenda, setAgenda] = useState([])
  const [configRows, setConfigRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(emptyForm)
  const [novoOpen, setNovoOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [viewMode, setViewMode] = useState('week')
  const [anchorDate, setAnchorDate] = useState(() => formatDateKey(new Date()))
  const agendaConfig = useMemo(
    () => resolveAgendaConfigRows(configRows, unidadeAtual?.id || null),
    [configRows, unidadeAtual?.id],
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

  useEffect(() => {
    let ativo = true
    if (!tenantAtual?.id || !form.unidadeId) {
      setSalas([])
      return () => { ativo = false }
    }
    listarSalasClinica({ tenantId: tenantAtual.id, unidadeId: form.unidadeId })
      .then((items) => {
        if (!ativo) return
        setSalas(items)
        setForm((current) => current.salaId && !items.some((sala) => sala.id === current.salaId)
          ? { ...current, salaId: '' }
          : current)
      })
      .catch((error) => {
        if (ativo) notify.error(error.message || 'Falha ao carregar salas da unidade.')
      })
    return () => { ativo = false }
  }, [tenantAtual?.id, form.unidadeId])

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
      salaId: prefill.salaId || '',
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

  const mudarStatus = async (id, status, motivoCancelamento = null) => {
    try {
      await atualizarStatusAgendaClinica({ tenantId: tenantAtual.id, id, status, motivoCancelamento })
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

      return !agenda.some((item) => {
        if (['cancelado', 'faltou'].includes(item.status)) return false
        const sobrepoe = new Date(item.inicio) < end && new Date(item.fim || item.inicio) > start
        const conflitoProfissional = !form.encaixe
          && String(item.profissional_id || '') === String(form.profissionalId)
          && sobrepoe
        const conflitoSala = Boolean(form.salaId)
          && String(item.sala_id || '') === String(form.salaId)
          && sobrepoe
        return conflitoProfissional || conflitoSala
      })
    })
  }, [form.inicio, form.profissionalId, form.unidadeId, form.tipo, form.encaixe, form.salaId, profissionais, configForm, agenda])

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
      salaId: '',
      profissionalId: '',
      fim: current.inicio ? aplicarDuracao(current.inicio, current.tipo, unidadeId) : '',
    }))
  }

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Agenda clínica"
        description="Organize consultas, retornos, terapias, exames e procedimentos com duração configurável e disponibilidade real do profissional."
        icon={CalendarDays}
        eyebrow="Clínica › Agenda"
        meta={<ClinicStatusBadge tone="emerald">{unidadeAtual?.nome || 'Todas as unidades'}</ClinicStatusBadge>}
      />

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard
          label="Agendamentos no período"
          value={agenda.length}
          hint="considerando os filtros da unidade"
          icon={CalendarDays}
          tone="sky"
        />
        <ClinicMetricCard
          label="Confirmados"
          value={agenda.filter((item) => item.status === 'confirmado').length}
          hint="aguardando chegada/check-in"
          icon={CheckCircle2}
          tone="emerald"
        />
        <ClinicMetricCard
          label="Em fluxo hoje"
          value={agenda.filter((item) => ['presente','atendido'].includes(item.status)).length}
          hint="check-in ou atendimento concluído"
          icon={Clock3}
          tone="violet"
        />
        <ClinicMetricCard
          label="Profissionais visíveis"
          value={profissionais.length}
          hint="compatíveis com a unidade atual"
          icon={UserRound}
          tone="amber"
        />
      </section>

      <ClinicAgendaBoard
        agenda={agenda}
        pacientes={pacientes}
        profissionais={profissionais}
        unidadeAtual={unidadeAtual}
        agendaConfig={agendaConfig}
        loading={loading}
        anchorDate={anchorDate}
        setAnchorDate={setAnchorDate}
        viewMode={viewMode}
        setViewMode={setViewMode}
        onCreate={() => abrirNovo()}
        onCreateAt={(dayKey, slot, profissionalId) => abrirNovo({
          inicio: dayKey + 'T' + slot,
          profissionalId,
        })}
        onStatus={mudarStatus}
        onCheckin={fazerCheckin}
      />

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
              <div className="space-y-4">
                <ClinicFormHint>
                  Escolha a unidade e o paciente. O convênio é opcional e pode ser deixado como particular.
                </ClinicFormHint>
                <ClinicFormSection title="Paciente e unidade" description="Identificação de onde e para quem o atendimento será agendado." tone="blue">
                  <ClinicFormGrid>
                    <ClinicFormField label="Unidade" required>
                      <ClinicCombobox
                        required
                        disabled={Boolean(unidadeAtual?.id)}
                        value={form.unidadeId}
                        onChange={(value) => onUnitChange(value)}
                        placeholder="Selecione a unidade"
                        searchPlaceholder="Digite o nome da unidade..."
                        options={unidades.filter((item) => item.status !== 'inativo').map((item) => ({
                          value: item.id,
                          label: item.nome,
                          description: [item.cidade, item.uf].filter(Boolean).join(' · '),
                        }))}
                      />
                    </ClinicFormField>
                    <ClinicFormField label="Paciente" required>
                      <ClinicCombobox
                        required
                        value={form.pacienteId}
                        onChange={(value) => setForm({ ...form, pacienteId: value, beneficiarioId: '' })}
                        placeholder="Selecione o paciente"
                        searchPlaceholder="Digite nome, CPF ou prontuário..."
                        emptyText="Nenhum paciente encontrado."
                        options={pacientes.map((item) => ({
                          value: item.id,
                          label: item.nome,
                          description: [item.cpf ? 'CPF ' + item.cpf : '', item.numero_prontuario ? 'Prontuário ' + item.numero_prontuario : ''].filter(Boolean).join(' · '),
                        }))}
                      />
                    </ClinicFormField>
                    <ClinicFormField label="Convênio / carteira" className="md:col-span-2">
                      <ClinicCombobox
                        value={form.beneficiarioId}
                        onChange={(value) => setForm({ ...form, beneficiarioId: value })}
                        placeholder="Particular / sem carteira selecionada"
                        searchPlaceholder="Digite convênio, plano ou carteirinha..."
                        options={beneficiosPaciente.map((item) => ({
                          value: item.id,
                          label: item.convenios?.nome || 'Convênio',
                          description: [item.plano, item.numero_carteira].filter(Boolean).join(' · '),
                        }))}
                      />
                    </ClinicFormField>
                  </ClinicFormGrid>
                </ClinicFormSection>
              </div>
            )}

            {step === 1 && (
              <div className="space-y-4">
                <ClinicFormSection title="Profissional e horário" description="A duração e os horários livres respeitam a configuração da unidade e a escala do profissional." tone="blue">
                <ClinicFormGrid columns={3}>
                  <ClinicFormField label="Profissional" required>
                    <ClinicCombobox
                      required
                      value={form.profissionalId}
                      onChange={(value) => setForm({ ...form, profissionalId: value })}
                      placeholder="Selecione o profissional"
                      searchPlaceholder="Digite nome, especialidade, conselho ou CBO..."
                      options={profissionaisDisponiveis.map((item) => ({
                        value: item.id,
                        label: item.nome,
                        description: [item.especialidade, item.cbo ? 'CBO ' + item.cbo : '', item.conselho ? item.conselho + ' ' + (item.numero_conselho || '') : ''].filter(Boolean).join(' · '),
                      }))}
                    />
                  </ClinicFormField>

                  <ClinicFormField label="Sala / consultório">
                    <ClinicCombobox
                      value={form.salaId}
                      onChange={(value) => setForm({ ...form, salaId: value })}
                      disabled={!salas.length}
                      placeholder={salas.length ? 'Sem sala específica' : 'Cadastre salas nesta unidade'}
                      searchPlaceholder="Buscar sala, consultório ou código..."
                      options={salas.map((sala) => ({
                        value: sala.id,
                        label: sala.codigo + ' · ' + sala.nome,
                        description: [sala.tipo, 'Capacidade ' + sala.capacidade, sala.acessivel ? 'Acessível' : ''].filter(Boolean).join(' · '),
                      }))}
                    />
                  </ClinicFormField>

                  <ClinicFormField label="Tipo de atendimento">
                    <ClinicCombobox
                      value={form.tipo}
                      onChange={(value) => onTypeChange(value)}
                      searchPlaceholder="Digite o tipo de atendimento..."
                      options={Object.entries(appointmentTypes).map(([value, label]) => ({ value, label }))}
                    />
                  </ClinicFormField>

                  <ClinicFormField label="Duração configurada">
                    <div className="flex h-[42px] items-center rounded-lg border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-700">
                      {durationForType(configForm, form.tipo)} minutos
                    </div>
                  </ClinicFormField>

                  <ClinicFormField label="Início" required className="md:col-span-2">
                    <input required type="datetime-local" className={clinicFieldClass} value={form.inicio} onChange={(event) => onStartChange(event.target.value)} />
                  </ClinicFormField>

                  <ClinicFormField label="Término automático">
                    <input readOnly type="datetime-local" className={clinicFieldClass + ' bg-slate-50'} value={form.fim} />
                  </ClinicFormField>

                  <ClinicFormField label="Recorrência">
                    <ClinicCombobox
                      disabled={form.encaixe}
                      value={form.recorrencia}
                      onChange={(value) => setForm({
                        ...form,
                        recorrencia: value,
                        repeticoes: value === 'nenhuma' ? '1' : (form.repeticoes === '1' ? '4' : form.repeticoes),
                      })}
                      options={[
                        { value: 'nenhuma', label: 'Sem recorrência' },
                        { value: 'semanal', label: 'Semanal' },
                        { value: 'quinzenal', label: 'Quinzenal' },
                      ]}
                    />
                  </ClinicFormField>

                  <ClinicFormField label="Ocorrências">
                    <input
                      type="number"
                      min="1"
                      max="52"
                      disabled={form.recorrencia === 'nenhuma'}
                      className={clinicFieldClass}
                      value={form.repeticoes}
                      onChange={(event) => setForm({ ...form, repeticoes: event.target.value })}
                    />
                  </ClinicFormField>

                  <ClinicFormField label="Encaixe">
                    <label className="flex h-[42px] items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700">
                      <input
                        type="checkbox"
                        checked={form.encaixe}
                        onChange={(event) => setForm({
                          ...form,
                          encaixe: event.target.checked,
                          motivoEncaixe: event.target.checked ? form.motivoEncaixe : '',
                          recorrencia: 'nenhuma',
                          repeticoes: '1',
                        })}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600"
                      />
                      Permitir encaixe no horário do profissional
                    </label>
                  </ClinicFormField>

                  {form.encaixe && (
                    <ClinicFormField label="Motivo do encaixe" required className="md:col-span-2">
                      <input
                        required
                        className={clinicFieldClass}
                        placeholder="Ex.: retorno prioritário, orientação do profissional..."
                        value={form.motivoEncaixe}
                        onChange={(event) => setForm({ ...form, motivoEncaixe: event.target.value })}
                      />
                    </ClinicFormField>
                  )}

                  <ClinicFormField label="Observação" className="md:col-span-2 xl:col-span-3">
                    <input className={clinicFieldClass} placeholder="Observação do agendamento" value={form.observacao} onChange={(event) => setForm({ ...form, observacao: event.target.value })} />
                  </ClinicFormField>
                </ClinicFormGrid>
                </ClinicFormSection>

                {form.profissionalId && form.inicio && (
                  <div className="rounded-xl border border-sky-100 bg-sky-50/50 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-slate-900">Horários disponíveis</p>
                        <p className="mt-0.5 text-[10px] text-slate-500">{form.encaixe ? 'Encaixe permite selecionar horários já ocupados do profissional, mantendo escala e indisponibilidades.' : 'Gerados pela escala do profissional, unidade e duração do atendimento.'}</p>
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
                      {!availableSlots.length && <p className="text-xs text-amber-700">{form.encaixe ? 'Nenhum horário compatível com a escala do profissional nessa data.' : 'Nenhum horário livre encontrado nessa data. Ative Encaixe se houver autorização para sobreposição.'}</p>}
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
                  <p className="mt-1 text-xs text-slate-500">Sala: {salas.find((sala) => sala.id === form.salaId)?.nome || 'Sem sala específica'}</p>
                  <p className="mt-2 text-xs font-semibold text-[#0757f2]">{durationForType(configForm, form.tipo)} minutos · término {form.fim ? hhmm(form.fim) : 'automático'}</p>
                  {form.encaixe && (
                    <p className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-700">
                      Encaixe · {form.motivoEncaixe || 'motivo não informado'}
                    </p>
                  )}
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
