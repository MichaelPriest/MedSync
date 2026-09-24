import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, FilePlus2, FileText, Loader2, Plus, Stethoscope, UserRound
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
  abrirAtendimentoClinica, gerarGuiaRascunhoClinica, listarAtendimentosClinica,
  listarBeneficiariosClinica, listarPacientesClinica, listarProfissionaisClinica
} from '../../../services/clinicaTissRuntimeService'

const statusTone = {
  aberto: 'sky',
  em_atendimento: 'amber',
  pronto_faturar: 'emerald',
  encerrado: 'slate',
  cancelado: 'rose',
}

export default function AtendimentosClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [beneficiarios, setBeneficiarios] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [atendimentos, setAtendimentos] = useState([])
  const [gerando, setGerando] = useState(null)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({
    pacienteId: '', beneficiarioId: '', profissionalId: '',
    tipoAtendimento: 'ambulatorial', tipoGuiaTiss: 'SP_SADT',
    caraterAtendimento: 'ELETIVO', indicacaoClinica: ''
  })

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
    } catch (error) {
      notify.error(error.message || 'Falha ao carregar atendimentos.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const beneficiosPaciente = useMemo(
    () => beneficiarios.filter((b) => b.paciente_id === form.pacienteId),
    [beneficiarios, form.pacienteId]
  )

  const stats = useMemo(() => ({
    total: atendimentos.length,
    abertos: atendimentos.filter((a) => ['aberto', 'em_atendimento'].includes(a.status)).length,
    faturar: atendimentos.filter((a) => a.status === 'pronto_faturar').length,
  }), [atendimentos])

  const abrir = async (event) => {
    event.preventDefault()
    try {
      await abrirAtendimentoClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        payload: form
      })
      notify.success('Atendimento aberto.')
      setForm({
        pacienteId: '', beneficiarioId: '', profissionalId: '',
        tipoAtendimento: 'ambulatorial', tipoGuiaTiss: 'SP_SADT',
        caraterAtendimento: 'ELETIVO', indicacaoClinica: ''
      })
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao abrir atendimento.')
    }
  }

  const gerarGuia = async (id) => {
    setGerando(id)
    try {
      const guia = await gerarGuiaRascunhoClinica({ tenantId: tenantAtual.id, atendimentoId: id })
      notify.success(`Guia ${guia.tipo_guia} criada em TISS ${guia.versao_tiss}.`)
      await carregar()
    } catch (error) {
      notify.error(error.message || 'Falha ao gerar guia TISS.')
    } finally {
      setGerando(null)
    }
  }

  return (
    <ClinicPage>
      <ClinicaTissNav />

      <ClinicPageHeader
        title="Atendimentos"
        description="Abra o atendimento já conectado ao beneficiário, profissional e família de guia TISS que seguirá para faturamento."
        icon={Stethoscope}
        meta={<ClinicStatusBadge tone="emerald">Fluxo assistencial</ClinicStatusBadge>}
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <ClinicMetricCard label="Atendimentos" value={stats.total} hint="registros carregados" icon={Activity} tone="sky" />
        <ClinicMetricCard label="Em fluxo" value={stats.abertos} hint="abertos ou em atendimento" icon={Stethoscope} tone="amber" />
        <ClinicMetricCard label="Prontos para faturar" value={stats.faturar} hint="guia clínica preparada" icon={FileText} tone="emerald" />
      </section>

      <ClinicPanel
        title="Abrir atendimento"
        description="Defina paciente, convênio, profissional, tipo de guia, caráter e indicação clínica."
        icon={Plus}
      >
        <form onSubmit={abrir} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <select required className={clinicFieldClass} value={form.pacienteId} onChange={(e) => setForm({ ...form, pacienteId: e.target.value, beneficiarioId: '' })}>
            <option value="">Paciente *</option>{pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
          <select required className={clinicFieldClass} value={form.beneficiarioId} onChange={(e) => setForm({ ...form, beneficiarioId: e.target.value })}>
            <option value="">Convênio/carteira *</option>{beneficiosPaciente.map((b) => <option key={b.id} value={b.id}>{b.convenios?.nome} · {b.numero_carteira}</option>)}
          </select>
          <select required className={clinicFieldClass} value={form.profissionalId} onChange={(e) => setForm({ ...form, profissionalId: e.target.value })}>
            <option value="">Profissional *</option>{profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome} · CBO {p.cbo || 'pendente'}</option>)}
          </select>
          <select className={clinicFieldClass} value={form.tipoGuiaTiss} onChange={(e) => setForm({ ...form, tipoGuiaTiss: e.target.value })}>
            <option value="CONSULTA">Consulta</option>
            <option value="SP_SADT">SP/SADT</option>
            <option value="SOLICITACAO_INTERNACAO">Solicitação de internação</option>
            <option value="RESUMO_INTERNACAO">Resumo de internação</option>
            <option value="HONORARIO_INDIVIDUAL">Honorário individual</option>
            <option value="ODONTOLOGIA">Odontologia</option>
          </select>
          <select className={clinicFieldClass} value={form.caraterAtendimento} onChange={(e) => setForm({ ...form, caraterAtendimento: e.target.value })}>
            <option value="ELETIVO">Eletivo</option><option value="URGENCIA_EMERGENCIA">Urgência/Emergência</option>
          </select>
          <select className={clinicFieldClass} value={form.tipoAtendimento} onChange={(e) => setForm({ ...form, tipoAtendimento: e.target.value })}>
            <option value="ambulatorial">Ambulatorial</option><option value="internacao">Internação</option><option value="hospital_dia">Hospital-dia</option>
          </select>
          <input className={`${clinicFieldClass} xl:col-span-2`} placeholder="Indicação clínica" value={form.indicacaoClinica} onChange={(e) => setForm({ ...form, indicacaoClinica: e.target.value })} />
          <button className={clinicPrimaryButtonClass}><Plus className="h-4 w-4" />Abrir atendimento</button>
        </form>
      </ClinicPanel>

      <ClinicPanel
        title="Atendimentos em operação"
        description="Cards compactos com paciente, convênio, profissional, CBO, guia e status."
        icon={Activity}
      >
        {loading ? <ClinicLoading label="Carregando atendimentos..." /> : atendimentos.length ? (
          <div className="grid gap-3 xl:grid-cols-2">
            {atendimentos.map((a) => (
              <article key={a.id} className="group rounded-2xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md">
                <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                  <div className="flex min-w-0 gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-sm">
                      <UserRound className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-950">{a.clinica_pacientes?.nome}</p>
                      <p className="mt-1 text-sm text-slate-600">{a.codigo_atendimento} · {a.convenios?.nome || 'Sem convênio'}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">
                        {a.tipo_guia_tiss} · {a.carater_atendimento} · {a.clinica_profissionais?.nome || 'Sem profissional'} · CBO {a.clinica_profissionais?.cbo || 'pendente'}
                      </p>
                    </div>
                  </div>
                  <ClinicStatusBadge tone={statusTone[a.status] || 'slate'}>{a.status}</ClinicStatusBadge>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <div className="text-xs text-slate-500">
                    Carteira <strong className="text-slate-700">{a.clinica_beneficiarios?.numero_carteira || '-'}</strong>
                  </div>
                  <button
                    disabled={gerando === a.id || a.status === 'pronto_faturar'}
                    onClick={() => gerarGuia(a.id)}
                    className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-violet-500 to-indigo-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {gerando === a.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />}
                    Gerar guia TISS
                  </button>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <ClinicEmptyState title="Nenhum atendimento aberto" description="Use o formulário acima para iniciar o fluxo assistencial." icon={Stethoscope} />
        )}
      </ClinicPanel>
    </ClinicPage>
  )
}
