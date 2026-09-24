import { useCallback, useEffect, useMemo, useState } from 'react'
import { CalendarDays, CheckCircle2, Loader2, Plus, XCircle } from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { atualizarStatusAgendaClinica, criarAgendamentoClinica, listarAgendaClinica, listarBeneficiariosClinica, listarPacientesClinica, listarProfissionaisClinica } from '../../../services/clinicaTissRuntimeService'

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

  const beneficiosPaciente = useMemo(() => beneficiarios.filter((b) => b.paciente_id === form.pacienteId), [beneficiarios, form.pacienteId])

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
    <div className="min-h-full bg-slate-50 p-4 md:p-6"><div className="mx-auto max-w-7xl space-y-5">
      <ClinicaTissNav />
      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <h1 className="flex items-center gap-2 text-xl font-bold"><CalendarDays className="h-5 w-5 text-sky-600" />Agenda clínica</h1>
        <form onSubmit={criar} className="mt-4 grid gap-3 md:grid-cols-3">
          <select required className="rounded-xl border px-3 py-2" value={form.pacienteId} onChange={(e) => setForm({ ...form, pacienteId: e.target.value, beneficiarioId: '' })}><option value="">Paciente *</option>{pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
          <select className="rounded-xl border px-3 py-2" value={form.beneficiarioId} onChange={(e) => setForm({ ...form, beneficiarioId: e.target.value })}><option value="">Convênio/carteira</option>{beneficiosPaciente.map((b) => <option key={b.id} value={b.id}>{b.convenios?.nome} · {b.numero_carteira}</option>)}</select>
          <select className="rounded-xl border px-3 py-2" value={form.profissionalId} onChange={(e) => setForm({ ...form, profissionalId: e.target.value })}><option value="">Profissional</option>{profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome} · CBO {p.cbo || 'pendente'}</option>)}</select>
          <input required type="datetime-local" className="rounded-xl border px-3 py-2" value={form.inicio} onChange={(e) => setForm({ ...form, inicio: e.target.value })} />
          <input type="datetime-local" className="rounded-xl border px-3 py-2" value={form.fim} onChange={(e) => setForm({ ...form, fim: e.target.value })} />
          <select className="rounded-xl border px-3 py-2" value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })}><option value="consulta">Consulta</option><option value="terapia">Terapia</option><option value="exame">Exame</option><option value="procedimento">Procedimento</option></select>
          <input className="rounded-xl border px-3 py-2 md:col-span-2" placeholder="Observação" value={form.observacao} onChange={(e) => setForm({ ...form, observacao: e.target.value })} />
          <button className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 font-medium text-white"><Plus className="h-4 w-4" />Agendar</button>
        </form>
      </div>

      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div> : <div className="space-y-3">
          {agenda.map((a) => <div key={a.id} className="flex flex-col justify-between gap-3 rounded-xl border p-4 md:flex-row md:items-center"><div><p className="font-semibold">{a.clinica_pacientes?.nome}</p><p className="text-sm text-slate-500">{new Date(a.inicio).toLocaleString('pt-BR')} · {a.clinica_profissionais?.nome || 'Profissional não definido'} · {a.convenios?.nome || 'Particular/sem convênio'}</p><p className="mt-1 text-xs uppercase tracking-wide text-slate-400">{a.status}</p></div><div className="flex gap-2"><button onClick={() => mudarStatus(a.id, 'confirmado')} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs text-emerald-700"><CheckCircle2 className="h-4 w-4" />Confirmar</button><button onClick={() => mudarStatus(a.id, 'cancelado')} className="inline-flex items-center gap-1 rounded-lg border px-3 py-2 text-xs text-rose-700"><XCircle className="h-4 w-4" />Cancelar</button></div></div>)}
          {!agenda.length && <p className="py-8 text-center text-sm text-slate-500">Nenhum agendamento.</p>}
        </div>}
      </div>
    </div></div>
  )
}
