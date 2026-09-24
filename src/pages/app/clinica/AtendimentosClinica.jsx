import { useCallback, useEffect, useMemo, useState } from 'react'
import { FilePlus2, Loader2, Plus, Stethoscope } from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { abrirAtendimentoClinica, gerarGuiaRascunhoClinica, listarAtendimentosClinica, listarBeneficiariosClinica, listarPacientesClinica, listarProfissionaisClinica } from '../../../services/clinicaTissRuntimeService'

export default function AtendimentosClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [beneficiarios, setBeneficiarios] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [atendimentos, setAtendimentos] = useState([])
  const [gerando, setGerando] = useState(null)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ pacienteId: '', beneficiarioId: '', profissionalId: '', tipoAtendimento: 'ambulatorial', tipoGuiaTiss: 'SP_SADT', caraterAtendimento: 'ELETIVO', indicacaoClinica: '' })

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [p, b, pr, a] = await Promise.all([
        listarPacientesClinica({ tenantId: tenantAtual.id }),
        listarBeneficiariosClinica({ tenantId: tenantAtual.id }),
        listarProfissionaisClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarAtendimentosClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setPacientes(p); setBeneficiarios(b); setProfissionais(pr); setAtendimentos(a)
    } catch (error) { notify.error(error.message || 'Falha ao carregar atendimentos.') }
    finally { setLoading(false) }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])
  const beneficiosPaciente = useMemo(() => beneficiarios.filter((b) => b.paciente_id === form.pacienteId), [beneficiarios, form.pacienteId])

  const abrir = async (event) => {
    event.preventDefault()
    try {
      await abrirAtendimentoClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null, payload: form })
      notify.success('Atendimento aberto.')
      setForm({ pacienteId: '', beneficiarioId: '', profissionalId: '', tipoAtendimento: 'ambulatorial', tipoGuiaTiss: 'SP_SADT', caraterAtendimento: 'ELETIVO', indicacaoClinica: '' })
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao abrir atendimento.') }
  }

  const gerarGuia = async (id) => {
    setGerando(id)
    try {
      const guia = await gerarGuiaRascunhoClinica({ tenantId: tenantAtual.id, atendimentoId: id })
      notify.success(`Guia ${guia.tipo_guia} criada em TISS ${guia.versao_tiss}.`)
      await carregar()
    } catch (error) { notify.error(error.message || 'Falha ao gerar guia TISS.') }
    finally { setGerando(null) }
  }

  return (
    <div className="min-h-full bg-slate-50 p-4 md:p-6"><div className="mx-auto max-w-7xl space-y-5">
      <ClinicaTissNav />
      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        <h1 className="flex items-center gap-2 text-xl font-bold"><Stethoscope className="h-5 w-5 text-sky-600" />Atendimentos</h1>
        <p className="mt-1 text-sm text-slate-500">O tipo de atendimento já define a família de guia TISS que será faturada.</p>
        <form onSubmit={abrir} className="mt-4 grid gap-3 md:grid-cols-3">
          <select required className="rounded-xl border px-3 py-2" value={form.pacienteId} onChange={(e) => setForm({ ...form, pacienteId: e.target.value, beneficiarioId: '' })}><option value="">Paciente *</option>{pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select>
          <select required className="rounded-xl border px-3 py-2" value={form.beneficiarioId} onChange={(e) => setForm({ ...form, beneficiarioId: e.target.value })}><option value="">Convênio/carteira *</option>{beneficiosPaciente.map((b) => <option key={b.id} value={b.id}>{b.convenios?.nome} · {b.numero_carteira}</option>)}</select>
          <select required className="rounded-xl border px-3 py-2" value={form.profissionalId} onChange={(e) => setForm({ ...form, profissionalId: e.target.value })}><option value="">Profissional *</option>{profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome} · CBO {p.cbo || 'pendente'}</option>)}</select>
          <select className="rounded-xl border px-3 py-2" value={form.tipoGuiaTiss} onChange={(e) => setForm({ ...form, tipoGuiaTiss: e.target.value })}><option value="CONSULTA">Consulta</option><option value="SP_SADT">SP/SADT</option><option value="SOLICITACAO_INTERNACAO">Solicitação de internação</option><option value="RESUMO_INTERNACAO">Resumo de internação</option><option value="HONORARIO_INDIVIDUAL">Honorário individual</option><option value="ODONTOLOGIA">Odontologia</option></select>
          <select className="rounded-xl border px-3 py-2" value={form.caraterAtendimento} onChange={(e) => setForm({ ...form, caraterAtendimento: e.target.value })}><option value="ELETIVO">Eletivo</option><option value="URGENCIA_EMERGENCIA">Urgência/Emergência</option></select>
          <select className="rounded-xl border px-3 py-2" value={form.tipoAtendimento} onChange={(e) => setForm({ ...form, tipoAtendimento: e.target.value })}><option value="ambulatorial">Ambulatorial</option><option value="internacao">Internação</option><option value="hospital_dia">Hospital-dia</option></select>
          <input className="rounded-xl border px-3 py-2 md:col-span-2" placeholder="Indicação clínica" value={form.indicacaoClinica} onChange={(e) => setForm({ ...form, indicacaoClinica: e.target.value })} />
          <button className="inline-flex items-center justify-center gap-2 rounded-xl bg-sky-600 px-4 py-2 font-medium text-white"><Plus className="h-4 w-4" />Abrir atendimento</button>
        </form>
      </div>

      <div className="rounded-2xl border bg-white p-5 shadow-sm">
        {loading ? <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin" /></div> : <div className="space-y-3">
          {atendimentos.map((a) => <div key={a.id} className="flex flex-col justify-between gap-3 rounded-xl border p-4 lg:flex-row lg:items-center"><div><p className="font-semibold">{a.clinica_pacientes?.nome}</p><p className="text-sm text-slate-500">{a.codigo_atendimento} · {a.convenios?.nome} · Carteira {a.clinica_beneficiarios?.numero_carteira || '-'}</p><p className="mt-1 text-xs text-slate-500">{a.tipo_guia_tiss} · {a.carater_atendimento} · {a.clinica_profissionais?.nome} · CBO {a.clinica_profissionais?.cbo || 'pendente'}</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs">{a.status}</span><button disabled={gerando === a.id || a.status === 'pronto_faturar'} onClick={() => gerarGuia(a.id)} className="inline-flex items-center gap-2 rounded-lg bg-violet-600 px-3 py-2 text-xs font-medium text-white disabled:opacity-50">{gerando === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />}Gerar guia TISS</button></div></div>)}
          {!atendimentos.length && <p className="py-8 text-center text-sm text-slate-500">Nenhum atendimento aberto.</p>}
        </div>}
      </div>
    </div></div>
  )
}
