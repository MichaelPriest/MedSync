import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CalendarDays, CheckCircle2, Clock3, Loader2, Plus, UserRound, XCircle
} from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicPanel,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import {
  atualizarStatusAgendaClinica, criarAgendamentoClinica, listarAgendaClinica,
  listarBeneficiariosClinica, listarPacientesClinica, listarProfissionaisClinica
} from '../../../services/clinicaTissRuntimeService'

const statusTone = {
  confirmado: 'emerald',
  cancelado: 'rose',
  agendado: 'sky',
  aguardando: 'amber',
}

export default function AgendaClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [beneficiarios, setBeneficiarios] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [agenda, setAgenda] = useState([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ pacienteId: '', beneficiarioId: '', profissionalId: '', inicio: '', fim: '', tipo: 'consulta', observacao: '' })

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
    confirmados: agenda.filter((a) => a.status === 'confirmado').length,
    cancelados: agenda.filter((a) => a.status === 'cancelado').length,
  }), [agenda])

  const criar = async (event) => {
    event.preventDefault()
    try {
      const beneficio = beneficiarios.find((b) => b.id === form.beneficiarioId)
      await criarAgendamentoClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        payload: { ...form, convenioId: beneficio?.convenio_id || null },
      })
      notify.success('Agendamento criado.')
      setForm({ pacienteId: '', beneficiarioId: '', profissionalId: '', inicio: '', fim: '', tipo: 'consulta', observacao: '' })
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao agendar.') }
  }

  const mudarStatus = async (id, status) => {
    try {
      await atualizarStatusAgendaClinica({ tenantId: tenantAtual.id, id, status })
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao atualizar agenda.') }
  }

  return (
    <ClinicPage>
      <ClinicaTissNav />

      <ClinicPageHeader
        title="Agenda clínica"
        description="Organize consultas, terapias, exames e procedimentos com paciente, convênio e profissional no mesmo fluxo."
        icon={CalendarDays}
        meta={<ClinicStatusBadge tone="sky">Operação diária</ClinicStatusBadge>}
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <ClinicMetricCard label="Agendamentos" value={stats.total} hint="itens no período carregado" icon={CalendarDays} tone="sky" />
        <ClinicMetricCard label="Confirmados" value={stats.confirmados} hint="presenças confirmadas" icon={CheckCircle2} tone="emerald" />
        <ClinicMetricCard label="Cancelados" value={stats.cancelados} hint="agenda cancelada" icon={XCircle} tone="rose" />
      </section>

      <ClinicPanel
        title="Novo agendamento"
        description="Preencha paciente, convênio, profissional, horário e tipo de atendimento."
        icon={Plus}
      >
        <form onSubmit={criar} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <select required className={clinicFieldClass} value={form.pacienteId} onChange={(e) => setForm({ ...form, pacienteId: e.target.value, beneficiarioId: '' })}>
            <option value="">Paciente *</option>{pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          <select className={clinicFieldClass} value={form.beneficiarioId} onChange={(e) => setForm({ ...form, beneficiarioId: e.target.value })}>
            <option value="">Convênio/carteira</option>{beneficiosPaciente.map((b) => <option key={b.id} value={b.id}>{b.convenios?.nome} · {b.numero_carteira}</option>)}
          </select>
          <select className={clinicFieldClass} value={form.profissionalId} onChange={(e) => setForm({ ...form, profissionalId: e.target.value })}>
            <option value="">Profissional</option>{profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome} · CBO {p.cbo || 'pendente'}</option>)}
          </select>
          <input required type="datetime-local" className={clinicFieldClass} value={form.inicio} onChange={(e) => setForm({ ...form, inicio: e.target.value })} />
          <input type="datetime-local" className={clinicFieldClass} value={form.fim} onChange={(e) => setForm({ ...form, fim: e.target.value })} />
          <select className={clinicFieldClass} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}>
            <option value="consulta">Consulta</option><option value="terapia">Terapia</option><option value="exame">Exame</option><option value="procedimento">Procedimento</option>
          </select>
          <input className={`${clinicFieldClass} xl:col-span-2`} placeholder="Observação" value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
          <button className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Agendar</button>
        </form>
      </ClinicPanel>

      <ClinicPanel
        title="Agenda operacional"
        description="Ações rápidas para confirmar ou cancelar cada compromisso."
        icon={Clock3}
      >
        {loading ? <ClinicLoading label="Carregando agenda..." /> : agenda.length ? (
          <div className="grid gap-3 xl:grid-cols-2">
            {agenda.map((a) => (
              <article key={a.id} className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sm">
                      <UserRound className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-950">{a.clinica_pacientes?.nome}</p>
                      <p className="mt-1 text-sm text-slate-600">{new Date(a.inicio).toLocaleString('pt-BR')}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {a.clinica_profissionais?.nome || 'Profissional não definido'} · {a.convenios?.nome || 'Particular/sem convênio'}
                      </p>
                    </div>
                  </div>
                  <ClinicStatusBadge tone={statusTone[a.status] || 'slate'}>{a.status}</ClinicStatusBadge>
                </div>

                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                  <button onClick={() => mudarStatus(a.id, 'confirmado')} className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100">
                    <CheckCircle2 className="h-4 w-4" />Confirmar
                  </button>
                  <button onClick={() => mudarStatus(a.id, 'cancelado')} className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100">
                    <XCircle className="h-4 w-4" />Cancelar
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <ClinicEmptyState title="Nenhum agendamento" description="Use o formulário acima para criar o primeiro compromisso da agenda." icon={CalendarDays} />
        )}
      </ClinicPanel>
    </ClinicPage>
  )
}
