import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  CreditCard, Filter, Loader2, Mail, MoreHorizontal, Phone, Plus,
  ShieldCheck, UserRound, UsersRound
} from 'lucide-react'
import {
  ClinicEmptyState,
  ClinicLoading,
  ClinicMetricCard,
  ClinicPage,
  ClinicPageHeader,
  ClinicPanel,
  ClinicSearch,
  ClinicStatusBadge,
  clinicFieldClass,
  clinicPrimaryButtonClass,
  clinicSecondaryButtonClass,
} from '../../../components/clinica/ClinicUI'
import {
  ClinicDrawer,
  ClinicModal,
  ClinicStepper,
  ClinicTabs,
} from '../../../components/clinica/ClinicOverlay'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { clinicSuccess, clinicWarning } from '../../../lib/clinicFeedback'
import { supabase } from '../../../lib/supabase/client'
import { integracaoTissService } from '../../../services/integracaoTissService'
import { criarPacienteClinica, listarPacientesClinica } from '../../../services/clinicaTissRuntimeService'

const vazio = {
  nome: '', cpf: '', cns: '', dataNascimento: '', sexo: '', telefone: '', email: '',
  convenioId: '', numeroCarteira: '', plano: '', validadeCarteira: '',
}

const steps = [
  { id: 'pessoal', label: 'Dados pessoais', description: 'Identificação e contato' },
  { id: 'convenio', label: 'Convênio', description: 'Beneficiário e carteirinha' },
  { id: 'confirmacao', label: 'Confirmação', description: 'Revisar e cadastrar' },
]

const ageFromDate = (value) => {
  if (!value) return null
  const birth = new Date(value + (String(value).length === 10 ? 'T00:00:00' : ''))
  if (Number.isNaN(birth.getTime())) return null
  const now = new Date()
  let age = now.getFullYear() - birth.getFullYear()
  const beforeBirthday = now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())
  if (beforeBirthday) age -= 1
  return age
}

export default function PacientesClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [pacientes, setPacientes] = useState([])
  const [convenios, setConvenios] = useState([])
  const [busca, setBusca] = useState('')
  const [form, setForm] = useState(vazio)
  const [loading, setLoading] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [checando, setChecando] = useState(null)
  const [novoOpen, setNovoOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [drawerPaciente, setDrawerPaciente] = useState(null)
  const [tab, setTab] = useState('todos')

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [lista, conv] = await Promise.all([
        listarPacientesClinica({ tenantId: tenantAtual.id }),
        supabase.from('convenios').select('id,nome,registro_ans,codigo_ans').eq('tenant_id', tenantAtual.id).eq('status', 'ativo').order('nome'),
      ])
      setPacientes(lista)
      if (conv.error) throw conv.error
      setConvenios(conv.data || [])
    } catch (error) {
      notify.error(error.message || 'Não foi possível carregar os pacientes.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const totalBeneficiarios = useMemo(
    () => pacientes.reduce((total, paciente) => total + (paciente.clinica_beneficiarios?.length || 0), 0),
    [pacientes]
  )

  const filtrados = useMemo(() => {
    const termo = busca.trim().toLowerCase()
    return pacientes.filter((p) => {
      const matchesSearch = !termo || [p.nome, p.nome_social, p.cpf, p.cns]
        .filter(Boolean).join(' ').toLowerCase().includes(termo)
      if (!matchesSearch) return false
      if (tab === 'beneficiarios') return Boolean(p.clinica_beneficiarios?.length)
      if (tab === 'sem-convenio') return !p.clinica_beneficiarios?.length
      return true
    })
  }, [pacientes, busca, tab])

  const abrirNovo = () => {
    setForm(vazio)
    setStep(0)
    setNovoOpen(true)
  }

  const salvar = async (event) => {
    event?.preventDefault()
    if (step < 2) {
      setStep((current) => Math.min(2, current + 1))
      return
    }

    setSalvando(true)
    try {
      const convenio = convenios.find((item) => item.id === form.convenioId)
      await criarPacienteClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
        paciente: form,
        beneficiario: form.convenioId && form.numeroCarteira ? {
          convenioId: form.convenioId,
          numeroCarteira: form.numeroCarteira,
          plano: form.plano,
          validadeCarteira: form.validadeCarteira,
          registroAns: convenio?.registro_ans || convenio?.codigo_ans || null,
        } : null,
      })
      setNovoOpen(false)
      setForm(vazio)
      setStep(0)
      await carregar()
      await clinicSuccess('Paciente cadastrado com sucesso!', 'O cadastro foi incluído na base clínica e já pode ser usado na agenda e nos atendimentos.')
    } catch (error) {
      notify.error(error.message || 'Falha ao cadastrar paciente.')
    } finally {
      setSalvando(false)
    }
  }

  const verificarElegibilidade = async (paciente, beneficio) => {
    setChecando(beneficio.id)
    try {
      const resposta = await integracaoTissService.verificarElegibilidade(
        beneficio.convenio_id,
        beneficio.numero_carteira,
        {
          unidade_id: unidadeAtual?.id || undefined,
          nome_beneficiario: paciente.nome,
        },
      )
      if (resposta?.elegivel) {
        await clinicSuccess('Elegibilidade confirmada!', 'Beneficiário elegível para atendimento na operadora.')
      } else {
        await clinicWarning('Elegibilidade não confirmada', resposta?.motivo_negativa || resposta?.resposta || 'A operadora não confirmou a elegibilidade deste beneficiário.')
      }
    } catch (error) {
      notify.error(error.message || 'Falha ao verificar elegibilidade TISS.')
    } finally {
      setChecando(null)
    }
  }

  const drawerBeneficios = drawerPaciente?.clinica_beneficiarios || []

  return (
    <ClinicPage>
      <ClinicPageHeader
        title="Pacientes e beneficiários"
        description="Gerencie pacientes, confira elegibilidade, carteirinhas e vínculos com convênios sem sair da mesma tela."
        icon={UsersRound}
        meta={<ClinicStatusBadge tone="sky">Cadastro assistencial</ClinicStatusBadge>}
        actions={
          <>
            <button type="button" className={clinicSecondaryButtonClass}>
              <Filter className="h-4 w-4" />Filtros avançados
            </button>
            <button type="button" onClick={abrirNovo} className={clinicPrimaryButtonClass}>
              <Plus className="h-4 w-4" />Novo paciente
            </button>
          </>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <ClinicMetricCard label="Pacientes cadastrados" value={pacientes.length} hint="base clínica atual" icon={UserRound} tone="sky" />
        <ClinicMetricCard label="Beneficiários ativos" value={totalBeneficiarios} hint="vínculos com operadoras" icon={CreditCard} tone="violet" />
        <ClinicMetricCard label="Elegibilidade pendente" value={Math.max(totalBeneficiarios - pacientes.filter((p) => p.clinica_beneficiarios?.length).length, 0)} hint="revisar antes do atendimento" icon={ShieldCheck} tone="amber" />
        <ClinicMetricCard label="Convênios ativos" value={convenios.length} hint="disponíveis para vínculo" icon={ShieldCheck} tone="emerald" />
      </section>

      <ClinicPanel
        title="Base de pacientes"
        description="Busca e filtros em tempo real. Clique em uma linha para abrir a visão 360º do paciente."
        icon={UsersRound}
      >
        <div className="space-y-4">
          <ClinicSearch value={busca} onChange={(event) => setBusca(event.target.value)} placeholder="Buscar por nome, CPF, CNS ou carteirinha..." />

          <ClinicTabs
            value={tab}
            onChange={setTab}
            items={[
              { value: 'todos', label: 'Todos', count: pacientes.length },
              { value: 'beneficiarios', label: 'Beneficiários', count: pacientes.filter((p) => p.clinica_beneficiarios?.length).length },
              { value: 'sem-convenio', label: 'Sem convênio', count: pacientes.filter((p) => !p.clinica_beneficiarios?.length).length },
            ]}
          />

          {loading ? <ClinicLoading label="Carregando pacientes..." /> : filtrados.length ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200">
              <div className="hidden grid-cols-[minmax(220px,1.5fr)_150px_170px_minmax(180px,1fr)_120px_44px] gap-3 bg-slate-50 px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-400 lg:grid">
                <span>Paciente</span><span>CPF</span><span>CNS</span><span>Convênio</span><span>Status</span><span />
              </div>
              <div className="divide-y divide-slate-100">
                {filtrados.map((p) => {
                  const principal = p.clinica_beneficiarios?.[0]
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setDrawerPaciente(p)}
                      className="group grid w-full gap-3 bg-white px-4 py-3 text-left transition hover:bg-sky-50/60 lg:grid-cols-[minmax(220px,1.5fr)_150px_170px_minmax(180px,1fr)_120px_44px] lg:items-center"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 font-bold text-white shadow-sm">
                          {(p.nome || '?').slice(0, 1).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-950">{p.nome}</p>
                          <p className="mt-0.5 text-xs text-slate-500">
                            {ageFromDate(p.data_nascimento) !== null ? `${ageFromDate(p.data_nascimento)} anos` : 'Idade não informada'}
                            {p.sexo ? ` · ${p.sexo}` : ''}
                          </p>
                        </div>
                      </div>
                      <p className="text-sm font-medium text-slate-700">{p.cpf || '—'}</p>
                      <p className="text-sm text-slate-600">{p.cns || '—'}</p>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-800">{principal?.convenios?.nome || 'Sem convênio'}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{principal?.plano || principal?.numero_carteira || 'Nenhum vínculo'}</p>
                      </div>
                      <ClinicStatusBadge tone={p.status === 'inativo' ? 'slate' : 'emerald'}>{p.status || 'ativo'}</ClinicStatusBadge>
                      <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-400 transition group-hover:border-sky-200 group-hover:text-sky-600">
                        <MoreHorizontal className="h-4 w-4" />
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ) : (
            <ClinicEmptyState title="Nenhum paciente encontrado" description="Cadastre um novo paciente ou ajuste os filtros da busca." icon={UsersRound} />
          )}
        </div>
      </ClinicPanel>

      <ClinicModal
        open={novoOpen}
        onOpenChange={setNovoOpen}
        title="Novo paciente"
        description="Cadastro em etapas para manter a operação rápida e organizada."
        size="xl"
        footer={
          <div className="flex items-center justify-between gap-3">
            <button type="button" onClick={() => step > 0 ? setStep(step - 1) : setNovoOpen(false)} className={clinicSecondaryButtonClass}>
              {step > 0 ? 'Voltar' : 'Cancelar'}
            </button>
            <button type="submit" form="clinic-new-patient" disabled={salvando} className={clinicPrimaryButtonClass}>
              {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
              {step < 2 ? 'Continuar' : 'Cadastrar paciente'}
            </button>
          </div>
        }
      >
        <div className="space-y-6">
          <ClinicStepper steps={steps} current={step} onChange={(index) => index < step && setStep(index)} />
          <form id="clinic-new-patient" onSubmit={salvar}>
            {step === 0 && (
              <div>
                <h3 className="text-base font-bold text-slate-950">Dados pessoais</h3>
                <p className="mt-1 text-sm text-slate-500">Informações básicas e contato do paciente.</p>
                <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  <input required className={clinicFieldClass} placeholder="Nome completo *" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} />
                  <input className={clinicFieldClass} placeholder="CPF" value={form.cpf} onChange={(e) => setForm({ ...form, cpf: e.target.value })} />
                  <input className={clinicFieldClass} placeholder="CNS" value={form.cns} onChange={(e) => setForm({ ...form, cns: e.target.value })} />
                  <input type="date" className={clinicFieldClass} value={form.dataNascimento} onChange={(e) => setForm({ ...form, dataNascimento: e.target.value })} />
                  <select className={clinicFieldClass} value={form.sexo} onChange={(e) => setForm({ ...form, sexo: e.target.value })}>
                    <option value="">Sexo</option><option value="F">Feminino</option><option value="M">Masculino</option><option value="I">Ignorado/outro</option>
                  </select>
                  <input className={clinicFieldClass} placeholder="Telefone" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
                  <input type="email" className={clinicFieldClass} placeholder="E-mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                </div>
              </div>
            )}

            {step === 1 && (
              <div>
                <h3 className="text-base font-bold text-slate-950">Convênio e beneficiário</h3>
                <p className="mt-1 text-sm text-slate-500">Vincule a carteirinha usada na elegibilidade e nas guias TISS.</p>
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  <select className={clinicFieldClass} value={form.convenioId} onChange={(e) => setForm({ ...form, convenioId: e.target.value })}>
                    <option value="">Convênio</option>{convenios.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                  </select>
                  <input className={clinicFieldClass} placeholder="Nº carteirinha" value={form.numeroCarteira} onChange={(e) => setForm({ ...form, numeroCarteira: e.target.value })} />
                  <input className={clinicFieldClass} placeholder="Plano" value={form.plano} onChange={(e) => setForm({ ...form, plano: e.target.value })} />
                  <input type="date" className={clinicFieldClass} value={form.validadeCarteira} onChange={(e) => setForm({ ...form, validadeCarteira: e.target.value })} />
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Paciente</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{form.nome || 'Nome não informado'}</p>
                  <p className="mt-1 text-sm text-slate-600">{form.cpf || 'CPF não informado'} · {form.cns || 'CNS não informado'}</p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-500">
                    {form.telefone && <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">{form.telefone}</span>}
                    {form.email && <span className="rounded-full bg-white px-2.5 py-1 ring-1 ring-slate-200">{form.email}</span>}
                  </div>
                </div>
                <div className="rounded-2xl border border-sky-100 bg-gradient-to-br from-sky-50 to-indigo-50 p-4">
                  <p className="text-xs font-bold uppercase tracking-wider text-sky-600">Beneficiário</p>
                  <p className="mt-2 text-lg font-bold text-slate-950">{convenios.find((c) => c.id === form.convenioId)?.nome || 'Sem convênio'}</p>
                  <p className="mt-1 text-sm text-slate-600">{form.numeroCarteira || 'Carteirinha não informada'}{form.plano ? ` · ${form.plano}` : ''}</p>
                </div>
              </div>
            )}
          </form>
        </div>
      </ClinicModal>

      <ClinicDrawer
        open={Boolean(drawerPaciente)}
        onOpenChange={(open) => !open && setDrawerPaciente(null)}
        title="Detalhes do paciente"
        description="Visão 360º do cadastro, beneficiários e elegibilidade."
        width="max-w-2xl"
        footer={
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setDrawerPaciente(null)} className={clinicSecondaryButtonClass}>Fechar</button>
          </div>
        }
      >
        {drawerPaciente && (
          <div className="space-y-5">
            <div className="flex items-start gap-4 rounded-3xl border border-sky-100 bg-gradient-to-r from-sky-50 to-indigo-50 p-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-2xl font-bold text-white shadow-lg">
                {(drawerPaciente.nome || '?').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-xl font-bold text-slate-950">{drawerPaciente.nome}</h3>
                  <ClinicStatusBadge tone="emerald">Paciente ativo</ClinicStatusBadge>
                </div>
                <p className="mt-1 text-sm text-slate-600">{drawerPaciente.cpf || 'CPF não informado'} · {drawerPaciente.cns ? `CNS ${drawerPaciente.cns}` : 'CNS não informado'}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {drawerPaciente.telefone && <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs text-slate-600 ring-1 ring-slate-200"><Phone className="h-3.5 w-3.5" />{drawerPaciente.telefone}</span>}
                  {drawerPaciente.email && <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs text-slate-600 ring-1 ring-slate-200"><Mail className="h-3.5 w-3.5" />{drawerPaciente.email}</span>}
                </div>
              </div>
            </div>

            <ClinicTabs
              value="visao"
              items={[
                { value: 'visao', label: 'Visão geral' },
                { value: 'beneficiarios', label: 'Beneficiários', count: drawerBeneficios.length },
                { value: 'atendimentos', label: 'Atendimentos' },
                { value: 'guias', label: 'Guias TISS' },
              ]}
            />

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-sm font-bold text-slate-900">Dados pessoais</p>
                <dl className="mt-3 space-y-3 text-sm">
                  <div><dt className="text-xs text-slate-400">Nome</dt><dd className="font-medium text-slate-800">{drawerPaciente.nome}</dd></div>
                  <div><dt className="text-xs text-slate-400">Data de nascimento</dt><dd className="font-medium text-slate-800">{drawerPaciente.data_nascimento || 'Não informada'}</dd></div>
                  <div><dt className="text-xs text-slate-400">Sexo</dt><dd className="font-medium text-slate-800">{drawerPaciente.sexo || 'Não informado'}</dd></div>
                </dl>
              </div>
              <div className="rounded-2xl border border-slate-200 p-4">
                <p className="text-sm font-bold text-slate-900">Convênio e elegibilidade</p>
                <div className="mt-3 space-y-3">
                  {drawerBeneficios.map((b) => (
                    <div key={b.id} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-slate-900">{b.convenios?.nome || 'Convênio'}</p>
                          <p className="mt-1 text-xs text-slate-500">Carteira {b.numero_carteira}{b.plano ? ` · ${b.plano}` : ''}</p>
                        </div>
                        <button
                          type="button"
                          disabled={checando === b.id}
                          onClick={() => verificarElegibilidade(drawerPaciente, b)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {checando === b.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                          Verificar
                        </button>
                      </div>
                    </div>
                  ))}
                  {!drawerBeneficios.length && <p className="text-sm text-slate-500">Nenhum beneficiário vinculado.</p>}
                </div>
              </div>
            </div>
          </div>
        )}
      </ClinicDrawer>
    </ClinicPage>
  )
}
