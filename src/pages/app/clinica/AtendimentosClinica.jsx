import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Activity, FilePlus2, FileText, Loader2, Plus, Stethoscope, UserRound
} from 'lucide-react'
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
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import {
  ClinicModal,
  ClinicStepper,
  ClinicTabs,
} from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess } from '../../../lib/clinicFeedback'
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

const emptyForm = {
  pacienteId: '', beneficiarioId: '', profissionalId: '',
  tipoAtendimento: 'ambulatorial', tipoGuiaTiss: 'SP_SADT',
  caraterAtendimento: 'ELETIVO', indicacaoClinica: ''
}

const steps = [
  { id: 'paciente', label: 'Paciente', description: 'Beneficiário e convênio' },
  { id: 'atendimento', label: 'Atendimento', description: 'Profissional e guia' },
  { id: 'confirmar', label: 'Confirmação', description: 'Revisar e abrir' },
]

export default function AtendimentosClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [beneficiarios, setBeneficiarios] = useState([])
  const [profissionais, setProfissionais] = useState([])
  const [atendimentos, setAtendimentos] = useState([])
  const [gerando, setGerando] = useState(null)
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState(emptyForm)
  const [novoOpen, setNovoOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [selecionadoId, setSelecionadoId] = useState(null)
  const [tab, setTab] = useState('atendimento')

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
      setSelecionadoId((current) => current || a?.[0]?.id || null)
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

  const selecionado = useMemo(
    () => atendimentos.find((item) => item.id === selecionadoId) || null,
    [atendimentos, selecionadoId]
  )

  const stats = useMemo(() => ({
    total: atendimentos.length,
    abertos: atendimentos.filter((a) => ['aberto', 'em_atendimento'].includes(a.status)).length,
    faturar: atendimentos.filter((a) => a.status === 'pronto_faturar').length,
  }), [atendimentos])

  const abrirModal = () => {
    setForm(emptyForm)
    setStep(0)
    setNovoOpen(true)
  }

  const abrir = async (event) => {
    event?.preventDefault()
    if (step < 2) {
      setStep((current) => Math.min(2, current + 1))
      return
    }
    try {
      const novo = await abrirAtendimentoClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        payload: form
      })
      setNovoOpen(false)
      setForm(emptyForm)
      setStep(0)
      await carregar()
      setSelecionadoId(novo?.id || null)
      await clinicSuccess('Atendimento aberto!', 'O atendimento foi iniciado e já está disponível no workspace clínico.')
    } catch (error) {
      notify.error(error.message || 'Falha ao abrir atendimento.')
    }
  }

  const gerarGuia = async (id) => {
    setGerando(id)
    try {
      const guia = await gerarGuiaRascunhoClinica({ tenantId: tenantAtual.id, atendimentoId: id })
      await carregar()
      await clinicSuccess('Guia TISS criada!', `Guia ${guia.tipo_guia} preparada na versão TISS ${guia.versao_tiss}.`)
    } catch (error) {
      notify.error(error.message || 'Falha ao gerar guia TISS.')
    } finally {
      setGerando(null)
    }
  }

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Atendimentos"
        description="Workspace clínico para abrir atendimentos, acompanhar o fluxo assistencial e preparar a guia TISS."
        icon={Stethoscope}
        meta={<ClinicStatusBadge tone="emerald">Fluxo assistencial</ClinicStatusBadge>}
        actions={
          <button type="button" onClick={abrirModal} className={clinicPrimaryButtonClass}>
            <Plus className="h-4 w-4" />Novo atendimento
          </button>
        }
      />

      <section className="grid gap-4 sm:grid-cols-3">
        <ClinicMetricCard label="Atendimentos" value={stats.total} hint="registros carregados" icon={Activity} tone="sky" />
        <ClinicMetricCard label="Em fluxo" value={stats.abertos} hint="abertos ou em atendimento" icon={Stethoscope} tone="amber" />
        <ClinicMetricCard label="Prontos para faturar" value={stats.faturar} hint="guia clínica preparada" icon={FileText} tone="emerald" />
      </section>

      <div className="grid gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <ClinicPanel
          title="Atendimentos"
          description="Selecione um atendimento para abrir o workspace."
          icon={Activity}
          contentClassName="p-3 sm:p-3"
        >
          {loading ? <ClinicLoading label="Carregando atendimentos..." /> : atendimentos.length ? (
            <div className="max-h-[720px] space-y-2 overflow-y-auto pr-1">
              {atendimentos.map((a) => {
                const active = a.id === selecionadoId
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => setSelecionadoId(a.id)}
                    className={`w-full rounded-2xl border p-3 text-left transition ${active
                      ? 'border-sky-300 bg-gradient-to-r from-sky-50 to-indigo-50 shadow-sm ring-2 ring-sky-100'
                      : 'border-slate-200 bg-white hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-sm'}`}
                  >
                    <div className="flex items-start gap-3">
                      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${active ? 'bg-gradient-to-br from-sky-500 to-indigo-600 text-white' : 'bg-slate-100 text-slate-500'}`}>
                        <UserRound className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="truncate text-sm font-semibold text-slate-950">{a.clinica_pacientes?.nome || 'Paciente'}</p>
                          <ClinicStatusBadge tone={statusTone[a.status] || 'slate'}>{a.status}</ClinicStatusBadge>
                        </div>
                        <p className="mt-1 truncate text-xs text-slate-500">{a.codigo_atendimento} · {a.tipo_guia_tiss}</p>
                        <p className="mt-1 truncate text-xs text-slate-400">{a.clinica_profissionais?.nome || 'Sem profissional'}</p>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          ) : (
            <ClinicEmptyState title="Nenhum atendimento aberto" description="Abra o primeiro atendimento para iniciar o fluxo clínico." icon={Stethoscope} />
          )}
        </ClinicPanel>

        <ClinicPanel
          title={selecionado ? selecionado.clinica_pacientes?.nome : 'Workspace clínico'}
          description={selecionado
            ? `${selecionado.codigo_atendimento} · ${selecionado.convenios?.nome || 'Sem convênio'} · ${selecionado.clinica_profissionais?.nome || 'Sem profissional'}`
            : 'Selecione um atendimento para visualizar os dados.'}
          icon={Stethoscope}
          action={selecionado && <ClinicStatusBadge tone={statusTone[selecionado.status] || 'slate'}>{selecionado.status}</ClinicStatusBadge>}
        >
          {!selecionado ? (
            <ClinicEmptyState title="Selecione um atendimento" description="Os dados clínicos e ações do atendimento aparecerão aqui." icon={Activity} />
          ) : (
            <div className="space-y-5">
              <div className="grid gap-3 md:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Atendimento</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{selecionado.codigo_atendimento}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Profissional</p>
                  <p className="mt-1 truncate text-sm font-semibold text-slate-900">{selecionado.clinica_profissionais?.nome || '—'}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">CBO</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{selecionado.clinica_profissionais?.cbo || 'Pendente'}</p>
                </div>
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Guia</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{selecionado.tipo_guia_tiss}</p>
                </div>
              </div>

              <ClinicTabs
                value={tab}
                onChange={setTab}
                items={[
                  { value: 'atendimento', label: 'Atendimento' },
                  { value: 'beneficiario', label: 'Beneficiário' },
                  { value: 'tiss', label: 'Guia TISS' },
                ]}
              />

              {tab === 'atendimento' && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <p className="text-sm font-bold text-slate-900">Indicação clínica</p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{selecionado.indicacao_clinica || 'Nenhuma indicação clínica registrada.'}</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 p-4">
                    <p className="text-sm font-bold text-slate-900">Contexto do atendimento</p>
                    <dl className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between gap-3"><dt className="text-slate-500">Tipo</dt><dd className="font-medium text-slate-800">{selecionado.tipo_atendimento || '—'}</dd></div>
                      <div className="flex justify-between gap-3"><dt className="text-slate-500">Caráter</dt><dd className="font-medium text-slate-800">{selecionado.carater_atendimento || '—'}</dd></div>
                    </dl>
                  </div>
                </div>
              )}

              {tab === 'beneficiario' && (
                <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-indigo-50 p-5">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-600">Convênio e carteirinha</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{selecionado.convenios?.nome || 'Sem convênio'}</p>
                  <p className="mt-1 text-sm text-slate-600">Carteira {selecionado.clinica_beneficiarios?.numero_carteira || 'não informada'}{selecionado.clinica_beneficiarios?.plano ? ` · ${selecionado.clinica_beneficiarios.plano}` : ''}</p>
                </div>
              )}

              {tab === 'tiss' && (
                <div className="rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 to-indigo-50 p-5">
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-violet-600">Preparação TISS</p>
                      <p className="mt-2 text-lg font-bold text-slate-950">{selecionado.tipo_guia_tiss}</p>
                      <p className="mt-1 text-sm text-slate-600">A guia será vinculada a este atendimento e seguirá para o faturamento clínico.</p>
                    </div>
                    <button
                      disabled={gerando === selecionado.id || selecionado.status === 'pronto_faturar'}
                      onClick={() => gerarGuia(selecionado.id)}
                      className={clinicPrimaryButtonClass}
                    >
                      {gerando === selecionado.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />}
                      Gerar guia TISS
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </ClinicPanel>
      </div>

      <ClinicModal
        open={novoOpen}
        onOpenChange={setNovoOpen}
        title="Abrir atendimento"
        description="Inicie o fluxo clínico já vinculado ao beneficiário e à família de guia TISS."
        size="xl"
        footer={
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => step > 0 ? setStep(step - 1) : setNovoOpen(false)} className={clinicSecondaryButtonClass}>
              {step > 0 ? 'Voltar' : 'Cancelar'}
            </button>
            <button type="submit" form="clinic-open-attendance" className={clinicPrimaryButtonClass}>
              {step < 2 ? 'Continuar' : 'Abrir atendimento'}
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <ClinicStepper steps={steps} current={step} onChange={(index) => index < step && setStep(index)} />
          <form id="clinic-open-attendance" onSubmit={abrir}>
            {step === 0 && (
              <div className="grid gap-3 md:grid-cols-2">
                <select required className={clinicFieldClass} value={form.pacienteId} onChange={(e) => setForm({ ...form, pacienteId: e.target.value, beneficiarioId: '' })}>
                  <option value="">Paciente *</option>{pacientes.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
                </select>
                <select required className={clinicFieldClass} value={form.beneficiarioId} onChange={(e) => setForm({ ...form, beneficiarioId: e.target.value })}>
                  <option value="">Convênio/carteira *</option>{beneficiosPaciente.map((b) => <option key={b.id} value={b.id}>{b.convenios?.nome} · {b.numero_carteira}</option>)}
                </select>
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                <select required className={clinicFieldClass} value={form.profissionalId} onChange={(e) => setForm({ ...form, profissionalId: e.target.value })}>
                  <option value="">Profissional *</option>{profissionais.map((p) => <option key={p.id} value={p.id}>{p.nome} · CBO {p.cbo || 'pendente'}</option>)}
                </select>
                <select className={clinicFieldClass} value={form.tipoGuiaTiss} onChange={(e) => setForm({ ...form, tipoGuiaTiss: e.target.value })}>
                  <option value="CONSULTA">Consulta</option><option value="SP_SADT">SP/SADT</option><option value="SOLICITACAO_INTERNACAO">Solicitação de internação</option><option value="RESUMO_INTERNACAO">Resumo de internação</option><option value="HONORARIO_INDIVIDUAL">Honorário individual</option><option value="ODONTOLOGIA">Odontologia</option>
                </select>
                <select className={clinicFieldClass} value={form.caraterAtendimento} onChange={(e) => setForm({ ...form, caraterAtendimento: e.target.value })}>
                  <option value="ELETIVO">Eletivo</option><option value="URGENCIA_EMERGENCIA">Urgência/Emergência</option>
                </select>
                <select className={clinicFieldClass} value={form.tipoAtendimento} onChange={(e) => setForm({ ...form, tipoAtendimento: e.target.value })}>
                  <option value="ambulatorial">Ambulatorial</option><option value="internacao">Internação</option><option value="hospital_dia">Hospital-dia</option>
                </select>
                <input className={`${clinicFieldClass} md:col-span-2`} placeholder="Indicação clínica" value={form.indicacaoClinica} onChange={(e) => setForm({ ...form, indicacaoClinica: e.target.value })} />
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
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-600">Atendimento</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{profissionais.find((p) => p.id === form.profissionalId)?.nome || 'Profissional não selecionado'}</p>
                  <p className="mt-1 text-sm text-slate-500">{form.tipoAtendimento} · {form.tipoGuiaTiss} · {form.caraterAtendimento}</p>
                </div>
              </div>
            )}
          </form>
        </div>
      </ClinicModal>
    </ClinicPage>
  )
}
