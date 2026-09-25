import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarDays, CheckCircle2, Clock3, Plus, UserRound, XCircle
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
import ClinicDataTable from '../../../components/clinica/ClinicDataTable'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
import {
  atualizarStatusAgendaClinica, checkinAgendaClinica, criarAgendamentoClinica, listarAgendaClinica,
  listarBeneficiariosClinica, listarPacientesClinica, listarProfissionaisClinica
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

const steps = [
  { id: 'paciente', label: 'Paciente', description: 'Identificação' },
  { id: 'agenda', label: 'Agenda', description: 'Data, hora e profissional' },
  { id: 'confirmar', label: 'Confirmação', description: 'Revisar agendamento' },
]

const emptyForm = { pacienteId: '', beneficiarioId: '', profissionalId: '', inicio: '', fim: '', tipo: 'consulta', observacao: '', recorrencia: 'nenhuma', repeticoes: '1' }

export default function AgendaClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [beneficiarios, setBeneficiarios] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [agenda, setAgenda] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(emptyForm)
  const [novoOpen, setNovoOpen] = useState(false)
  const [step, setStep] = useState(0)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [p, b, pr, a] = await Promise.all([
        listarPacientesClinica({ tenantId: tenantAtual.id }),
        listarBeneficiariosClinica({ tenantId: tenantAtual.id }),
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarAgendaClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setPacientes(p); setBeneficiarios(b); setProfissionais(pr); setAgenda(a)
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar agenda.')
    } finally { setLoading(false) }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const beneficiosPaciente = useMemo(
    () => beneficiarios.filter((b) => b.paciente_id === form.pacienteId),
    [beneficiarios, form.pacienteId]
  )

  const stats = useMemo(() => ({
    total: agenda.length,
    confirmados: agenda.filter((a) => ['confirmado', 'presente', 'atendido'].includes(a.status)).length,
    emFluxo: agenda.filter((a) => ['agendado', 'confirmado', 'presente'].includes(a.status)).length,
    concluidos: agenda.filter((a) => a.status === 'atendido').length,
    cancelados: agenda.filter((a) => ['cancelado', 'faltou'].includes(a.status)).length,
  }), [agenda])

  const abrirNovo = () => {
    setForm(emptyForm)
    setStep(0)
    setNovoOpen(true)
  }

  const criar = async (event) => {
    event?.preventDefault()
    if (step < 2) {
      setStep((current) => Math.min(2, current + 1))
      return
    }
    try {
      const beneficio = beneficiarios.find((b) => b.id === form.beneficiarioId)
      const resultado = await criarAgendamentoClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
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
          ? `${quantidade} agendamentos foram incluídos sem conflito de horário.`
          : 'O compromisso foi incluído na agenda clínica com sucesso.'
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao agendar.')
    }
  }

  const mudarStatus = async (id, status) => {
    try {
      await atualizarStatusAgendaClinica({ tenantId: tenantAtual.id, id, status })
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao atualizar agenda.') }
  }

  const fazerCheckin = async (id) => {
    try {
      const resultado = await checkinAgendaClinica({ tenantId: tenantAtual.id, agendaId: id })
      await carregar()
      await clinicSuccess(
        resultado?.ja_existente ? 'Atendimento já aberto' : 'Check-in realizado!',
        resultado?.codigo_atendimento
          ? `Atendimento ${resultado.codigo_atendimento} disponível no workspace clínico.`
          : 'O paciente foi marcado como presente e o atendimento está disponível.'
      )
    } catch (error) {
      notify.error(error.message || 'Falha ao realizar check-in.')
    }
  }

  const grouped = useMemo(() => {
    return [...agenda].sort((a, b) => new Date(a.inicio) - new Date(b.inicio))
  }, [agenda])

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Agenda clínica"
        description="Organize consultas, retornos, exames e procedimentos em um workspace diário com status e ações rápidas."
        icon={CalendarDays}
        meta={<ClinicStatusBadge tone="sky">Operação diária</ClinicStatusBadge>}
        actions={
          <button type="button" onClick={abrirNovo} className={clinicPrimaryButtonClass}>
            <Plus className="h-4 w-4" />Novo agendamento
          </button>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Agendamentos" value={stats.total} hint="itens carregados" icon={CalendarDays} tone="sky" />
        <ClinicMetricCard label="Confirmados" value={stats.confirmados} hint="confirmados, presentes ou atendidos" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Em fluxo" value={stats.emFluxo} hint="agendados, confirmados ou presentes" icon={Clock3} tone="amber" />
        <ClinicMetricCard label="Cancelados / faltas" value={stats.cancelados} hint="cancelados ou não compareceram" icon={XCircle} tone="rose" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.2fr)_360px]">
        <ClinicPanel
          title="Agenda operacional"
          description="Compromissos ordenados por horário, com confirmação, check-in, atendimento, falta e cancelamento."
          icon={Clock3}
        >
          <ClinicDataTable
            data={grouped}
            loading={loading}
            loadingLabel="Carregando agenda..."
            emptyTitle="Nenhum agendamento"
            emptyDescription="Use o botão Novo agendamento para criar o primeiro compromisso."
            emptyIcon={CalendarDays}
            minWidth="980px"
            pageSize={15}
            initialSort={{ key:'inicio', direction:'asc' }}
            columns={[
              { key:'inicio', header:'Data / hora', className:'text-xs font-semibold text-slate-800', cell:(a)=><div><p>{new Date(a.inicio).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})}</p><p className="mt-0.5 text-[10px] text-slate-400">{new Date(a.inicio).toLocaleDateString('pt-BR')}</p></div> },
              { key:'paciente', header:'Paciente', sortValue:(a)=>a.clinica_pacientes?.nome || '', cell:(a)=><div className="flex min-w-0 items-center gap-2"><div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-[#0757f2]"><UserRound className="h-4 w-4"/></div><div className="min-w-0"><p className="truncate text-xs font-semibold text-slate-900">{a.clinica_pacientes?.nome || 'Paciente'}</p><p className="mt-0.5 truncate text-[10px] text-slate-400">{a.tipo || 'Atendimento'}</p></div></div> },
              { key:'profissional', header:'Profissional', sortValue:(a)=>a.clinica_profissionais?.nome || '', className:'text-xs text-slate-600', cell:(a)=>a.clinica_profissionais?.nome || 'Profissional não definido' },
              { key:'convenio', header:'Convênio', sortValue:(a)=>a.convenios?.nome || '', className:'text-xs text-slate-600', cell:(a)=>a.convenios?.nome || 'Particular/sem convênio' },
              { key:'status', header:'Status', cell:(a)=><ClinicStatusBadge tone={statusTone[a.status] || 'slate'}>{statusLabel[a.status] || a.status}</ClinicStatusBadge> },
              { key:'acoes', header:'Ações', sortable:false, className:'min-w-[240px]', cell:(a)=><div className="flex flex-wrap gap-1.5">
                {a.status === 'agendado' && <button type="button" onClick={()=>mudarStatus(a.id,'confirmado')} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700">Confirmar</button>}
                {a.status === 'confirmado' && <button type="button" onClick={()=>fazerCheckin(a.id)} className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-[10px] font-semibold text-violet-700">Check-in</button>}
                {a.status === 'presente' && <button type="button" onClick={()=>mudarStatus(a.id,'atendido')} className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-700">Concluir</button>}
                {['agendado','confirmado'].includes(a.status) && <button type="button" onClick={()=>mudarStatus(a.id,'faltou')} className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[10px] font-semibold text-amber-700">Faltou</button>}
                {['agendado','confirmado'].includes(a.status) && <button type="button" onClick={()=>mudarStatus(a.id,'cancelado')} className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[10px] font-semibold text-rose-700">Cancelar</button>}
              </div> },
            ]}
          />
        </ClinicPanel>

        <ClinicPanel title="Resumo do dia" description="Leitura rápida da agenda atual." icon={CalendarDays}>
          <div className="space-y-3">
            {[
              ['Confirmados', stats.confirmados, 'emerald'],
              ['Em fluxo', stats.emFluxo, 'amber'],
              ['Atendidos', stats.concluidos, 'emerald'],
              ['Cancelados / faltas', stats.cancelados, 'rose'],
            ].map(([label, value, tone]) => (
              <div key={label} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <span className="text-sm font-semibold text-slate-700">{label}</span>
                <ClinicStatusBadge tone={tone}>{value}</ClinicStatusBadge>
              </div>
            ))}
            <button type="button" onClick={abrirNovo} className={`${clinicPrimaryButtonClass} w-full`}>
              <Plus className="h-4 w-4" />Novo agendamento
            </button>
          </div>
        </ClinicPanel>
      </div>

      <ClinicModal
        open={novoOpen}
        onOpenChange={setNovoOpen}
        title="Novo agendamento"
        description="Cadastre o compromisso em três etapas."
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
                <select required className={clinicFieldClass} value={form.pacienteId} onChange={(e) => setForm({ ...form, pacienteId: e.target.value, beneficiarioId: '' })}>
                  <option value="">Paciente *</option>{pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
                <select className={clinicFieldClass} value={form.beneficiarioId} onChange={(e) => setForm({ ...form, beneficiarioId: e.target.value })}>
                  <option value="">Convênio/carteira</option>{beneficiosPaciente.map((b) => <option key={b.id} value={b.id}>{b.convenios?.nome} · {b.numero_carteira}</option>)}
                </select>
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <select className={clinicFieldClass} value={form.profissionalId} onChange={(e) => setForm({ ...form, profissionalId: e.target.value })}>
                  <option value="">Profissional</option>{profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome} · CBO {p.cbo || 'pendente'}</option>)}
                </select>
                <input required type="datetime-local" className={clinicFieldClass} value={form.inicio} onChange={(e) => setForm({ ...form, inicio: e.target.value })} />
                <input type="datetime-local" className={clinicFieldClass} value={form.fim} onChange={(e) => setForm({ ...form, fim: e.target.value })} />
                <select className={clinicFieldClass} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
                  <option value="consulta">Consulta</option><option value="retorno">Retorno</option><option value="terapia">Terapia</option><option value="exame">Exame</option><option value="procedimento">Procedimento</option>
                </select>
                <select className={clinicFieldClass} value={form.recorrencia} onChange={(e) => setForm({ ...form, recorrencia: e.target.value, repeticoes: e.target.value === 'nenhuma' ? '1' : (form.repeticoes === '1' ? '4' : form.repeticoes) })}>
                  <option value="nenhuma">Sem recorrência</option>
                  <option value="semanal">Semanal</option>
                  <option value="quinzenal">Quinzenal</option>
                </select>
                <label className="space-y-1">
                  <span className="text-[10px] font-semibold text-slate-500">Ocorrências</span>
                  <input
                    type="number"
                    min="1"
                    max="52"
                    disabled={form.recorrencia === 'nenhuma'}
                    className={clinicFieldClass}
                    value={form.repeticoes}
                    onChange={(e) => setForm({ ...form, repeticoes: e.target.value })}
                  />
                </label>
                <input className={`${clinicFieldClass} md:col-span-2 xl:col-span-3`} placeholder="Observação" value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Paciente</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{pacientes.find((p) => p.id === form.pacienteId)?.nome || 'Paciente não selecionado'}</p>
                  <p className="mt-1 text-sm text-slate-500">{beneficiosPaciente.find((b) => b.id === form.beneficiarioId)?.convenios?.nome || 'Sem convênio selecionado'}</p>
                </div>
                <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-indigo-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-600">Agendamento</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{form.inicio ? new Date(form.inicio).toLocaleString('pt-BR') : 'Data não informada'}</p>
                  <p className="mt-1 text-sm text-slate-500">{profissionais.find((p) => p.id === form.profissionalId)?.nome || 'Profissional não selecionado'} · {form.tipo}</p>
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
