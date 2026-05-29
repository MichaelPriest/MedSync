import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Database,
  Download,
  FileCode2,
  FilePlus2,
  FileSpreadsheet,
  FileText,
  Filter,
  HeartPulse,
  Info,
  Layers,
  ListChecks,
  Loader,
  Lock,
  PackagePlus,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Stethoscope,
  Table2,
  UserPlus,
  UserRound,
  Users,
  WalletCards
} from 'lucide-react'
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'
import { notify } from '../../lib/notify'

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

const moduleRoutes = [
  {
    id: 'atendimento',
    title: 'Atendimento',
    subtitle: 'Cadastro, elegibilidade e execução assistencial',
    path: '/tiss/atendimento',
    icon: Stethoscope,
    color: 'from-emerald-500 to-teal-500'
  },
  {
    id: 'pacientes',
    title: 'Cadastro de Pacientes',
    subtitle: 'Beneficiários reais do fluxo TISS',
    path: '/tiss/pacientes',
    icon: Users,
    color: 'from-violet-500 to-purple-500'
  },
  {
    id: 'procedimentos',
    title: 'Procedimentos',
    subtitle: 'Itens executados e cobrados',
    path: '/tiss/procedimentos',
    icon: ClipboardList,
    color: 'from-amber-500 to-orange-500'
  },
  {
    id: 'faturamento',
    title: 'Faturamento TISS',
    subtitle: 'Lotes, guias, XML e protocolo de cobrança',
    path: '/tiss/faturamento',
    icon: WalletCards,
    color: 'from-sky-500 to-indigo-500'
  },
  {
    id: 'tabelas',
    title: 'Tabelas TISS/ANS',
    subtitle: 'Convênios, domínios e parametrizações',
    path: '/tiss/tabelas',
    icon: Table2,
    color: 'from-rose-500 to-pink-500'
  }
]

const workflow = [
  'Cadastrar paciente/beneficiário, convênio, carteirinha e unidade de atendimento',
  'Abrir atendimento de clínica, laboratório ou hospital com tipo de guia e autorização',
  'Lançar procedimentos executados com tabela, código TUSS, quantidade e valor',
  'Fechar atendimento para faturamento e gerar lote TISS por competência/convênio',
  'Enviar XML/lote, registrar protocolo, conciliar pagamento, glosas e recursos'
]

const tableReference = [
  { codigo: '22', nome: 'Procedimentos e eventos em saúde', origem: 'procedimentos das guias' },
  { codigo: '32', nome: 'Tipo de atendimento', origem: 'campo tipo_atendimento' },
  { codigo: '52', nome: 'Tipo de consulta', origem: 'campo tipo_consulta' },
  { codigo: '57', nome: 'Regime de atendimento', origem: 'campo regime_atendimento' }
]

const initialAtendimentoForm = {
  paciente_id: '',
  nome: '',
  cpf: '',
  data_nascimento: '',
  numero_carteira: '',
  validade_carteira: '',
  telefone: '',
  email: '',
  unidade_id: '',
  convenio_id: '',
  tipo_unidade: 'clinica',
  tipo_guia: 'consulta',
  data_atendimento: new Date().toISOString().split('T')[0],
  numero_guia_prestador: '',
  numero_guia_operadora: '',
  senha: '',
  carater_atendimento: 'eletivo',
  tipo_atendimento: 'consulta',
  observacoes: '',
  codigo_tabela: '22',
  codigo_procedimento: '',
  descricao: '',
  quantidade: '1',
  valor_unitario: '0'
}

const formatDate = (value) => {
  if (!value) return '-'
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const [year, month, day] = value.split('T')[0].split('-')
    return `${day}/${month}/${year}`
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '-'
  return date.toLocaleDateString('pt-BR')
}

const normalizeStatus = (status) => {
  if (!status) return 'Pendente'
  return String(status).replace(/_/g, ' ').toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase())
}

const getValue = (...values) => values.find((value) => value !== null && value !== undefined && value !== '')

const getConvenioName = (record) => record?.convenios?.nome || record?.convenio_nome || record?.convenio || 'Convênio não informado'

const getUnidadeName = (record) => record?.unidades?.nome || record?.unidade_nome || record?.unidade || 'Unidade não informada'

const getAtendimentoValor = (atendimento, procedimentos) => {
  const totalProcedimentos = procedimentos
    .filter((procedimento) => procedimento.atendimento_id === atendimento.id)
    .reduce((sum, procedimento) => sum + (Number(procedimento.valor_total) || 0), 0)

  return totalProcedimentos || Number(atendimento.valor_total) || 0
}

const extractProcedimentosFromGuias = (guias) => {
  const grouped = new Map()

  guias.forEach((guia) => {
    const procedimentos = Array.isArray(guia.procedimentos) ? guia.procedimentos : []
    procedimentos.forEach((procedimento) => {
      const codigo = getValue(procedimento.codigoProcedimento, procedimento.codigo, procedimento.codigo_procedimento, 'SEM_CODIGO')
      const descricao = getValue(procedimento.descricaoProcedimento, procedimento.descricao, procedimento.descricao_procedimento, 'Procedimento sem descrição')
      const codigoTabela = getValue(procedimento.codigoTabela, procedimento.tabela, procedimento.codigo_tabela, guia.codigo_tabela, '-')
      const quantidade = Number(getValue(procedimento.quantidade, procedimento.quantidadeExecutada, procedimento.qtd, 1)) || 1
      const valor = Number(getValue(procedimento.valorTotal, procedimento.valor_total, procedimento.valor, procedimento.valorUnitario, 0)) || 0
      const key = `${codigo}-${descricao}`
      const current = grouped.get(key) || { codigo, descricao, tabela: codigoTabela, quantidade: 0, valor: 0, guias: new Set(), origem: 'XML importado' }

      current.quantidade += quantidade
      current.valor += valor
      current.guias.add(guia.id)
      grouped.set(key, current)
    })
  })

  return Array.from(grouped.values())
    .map((item) => ({ ...item, guias: item.guias.size }))
    .sort((a, b) => b.valor - a.valor)
}

const extractPacientesFromGuias = (guias) => {
  const grouped = new Map()

  guias.forEach((guia) => {
    const carteira = getValue(guia.numero_carteira, guia.carteirinha, guia.beneficiario_numero)
    if (!carteira) return

    const current = grouped.get(carteira) || {
      id: carteira,
      nome: 'Beneficiário importado do XML',
      numero_carteira: carteira,
      guias: 0,
      atendimentos: 0,
      valor: 0,
      ultimaGuia: null,
      ultimaData: null,
      autorizacoes: new Set(),
      convenios: new Set(),
      origem: 'XML importado'
    }

    current.guias += 1
    current.valor += Number(getValue(guia.valor_informado_guia, guia.valor_total_guia, guia.valor_total, 0)) || 0
    current.ultimaGuia = getValue(guia.numero_guia_prestador, guia.numero_guia_operadora, guia.numero_guia, current.ultimaGuia)
    current.ultimaData = getValue(guia.data_solicitacao, guia.data_autorizacao, guia.data_inicio_fat, guia.created_at, current.ultimaData)
    if (guia.senha) current.autorizacoes.add(guia.senha)
    if (guia.convenio_id) current.convenios.add(guia.convenio_id)
    grouped.set(carteira, current)
  })

  return Array.from(grouped.values()).map((patient) => ({
    ...patient,
    autorizacoes: patient.autorizacoes.size,
    convenios: patient.convenios.size
  }))
}

const mergePacientes = (pacientesCadastrados, pacientesXml, atendimentos, procedimentos) => {
  const mapped = pacientesCadastrados.map((paciente) => {
    const atendimentosPaciente = atendimentos.filter((atendimento) => atendimento.paciente_id === paciente.id)
    const atendimentoIds = new Set(atendimentosPaciente.map((atendimento) => atendimento.id))
    const valor = procedimentos
      .filter((procedimento) => atendimentoIds.has(procedimento.atendimento_id))
      .reduce((sum, procedimento) => sum + (Number(procedimento.valor_total) || 0), 0)

    return {
      ...paciente,
      guias: atendimentosPaciente.length,
      atendimentos: atendimentosPaciente.length,
      valor,
      ultimaGuia: atendimentosPaciente[0]?.numero_guia_prestador || atendimentosPaciente[0]?.numero_guia_operadora,
      ultimaData: atendimentosPaciente[0]?.data_atendimento || paciente.updated_at,
      autorizacoes: atendimentosPaciente.filter((atendimento) => atendimento.senha).length,
      convenios: new Set(atendimentosPaciente.map((atendimento) => atendimento.convenio_id).filter(Boolean)).size,
      origem: 'Cadastro operacional'
    }
  })

  return [...mapped, ...pacientesXml].sort((a, b) => (b.valor || 0) - (a.valor || 0))
}

const mergeProcedimentos = (procedimentosCadastrados, procedimentosXml) => {
  const grouped = new Map()

  procedimentosCadastrados.forEach((procedimento) => {
    const codigo = procedimento.codigo_procedimento || 'SEM_CODIGO'
    const descricao = procedimento.descricao || 'Procedimento sem descrição'
    const key = `${codigo}-${descricao}`
    const current = grouped.get(key) || {
      codigo,
      descricao,
      tabela: procedimento.codigo_tabela || '22',
      quantidade: 0,
      valor: 0,
      guias: 0,
      origem: 'Atendimento operacional'
    }

    current.quantidade += Number(procedimento.quantidade) || 0
    current.valor += Number(procedimento.valor_total) || 0
    current.guias += 1
    grouped.set(key, current)
  })

  procedimentosXml.forEach((procedimento) => {
    const key = `${procedimento.codigo}-${procedimento.descricao}`
    const current = grouped.get(key) || { ...procedimento, quantidade: 0, valor: 0, guias: 0 }
    current.quantidade += Number(procedimento.quantidade) || 0
    current.valor += Number(procedimento.valor) || 0
    current.guias += Number(procedimento.guias) || 0
    grouped.set(key, current)
  })

  return Array.from(grouped.values()).sort((a, b) => b.valor - a.valor)
}

function StatCard({ title, value, detail, icon: Icon, tone }) {
  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{title}</p>
          <p className="mt-2 text-2xl font-bold text-gray-900">{value}</p>
          <p className="mt-1 text-sm text-gray-500">{detail}</p>
        </div>
        <div className={`rounded-2xl bg-gradient-to-br ${tone} p-3 shadow-md`}>
          <Icon className="h-5 w-5 text-white" />
        </div>
      </div>
    </div>
  )
}

function SectionCard({ title, description, icon: Icon, children, action, tone = 'sky' }) {
  const tones = {
    sky: 'from-sky-50 to-indigo-50 text-sky-700 ring-sky-100',
    emerald: 'from-emerald-50 to-teal-50 text-emerald-700 ring-emerald-100',
    violet: 'from-violet-50 to-purple-50 text-violet-700 ring-violet-100',
    amber: 'from-amber-50 to-orange-50 text-amber-700 ring-amber-100',
    rose: 'from-rose-50 to-pink-50 text-rose-700 ring-rose-100'
  }

  return (
    <section className="overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm">
      <div className={`flex flex-col gap-4 border-b border-gray-100 bg-gradient-to-r ${tones[tone] || tones.sky} p-5 sm:flex-row sm:items-center sm:justify-between`}>
        <div className="flex items-start gap-3">
          <div className="rounded-2xl bg-white/80 p-3 shadow-sm ring-1 ring-current/10">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-950">{title}</h2>
            <p className="text-sm leading-6 text-gray-600">{description}</p>
          </div>
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

function StatusBadge({ children, variant = 'blue' }) {
  const variants = {
    blue: 'bg-sky-50 text-sky-700 border-sky-100',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    purple: 'bg-purple-50 text-purple-700 border-purple-100',
    gray: 'bg-gray-50 text-gray-700 border-gray-100',
    rose: 'bg-rose-50 text-rose-700 border-rose-100'
  }

  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${variants[variant]}`}>{children}</span>
}

function EmptyState({ title, description, action }) {
  return (
    <div className="rounded-2xl border border-dashed border-gray-200 bg-gray-50/70 p-8 text-center">
      <Database className="mx-auto h-8 w-8 text-gray-400" />
      <h3 className="mt-3 font-bold text-gray-900">{title}</h3>
      <p className="mx-auto mt-2 max-w-xl text-sm text-gray-500">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

function ClinicalFlowBanner() {
  return (
    <div className="rounded-3xl border border-sky-100 bg-white p-5 shadow-sm">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-sky-600">Fluxo assistencial + financeiro</p>
          <h2 className="mt-1 text-xl font-bold text-gray-950">Da recepção ao lote TISS</h2>
        </div>
        <StatusBadge variant="blue">Clínica • Laboratório • Hospital</StatusBadge>
      </div>
      <div className="grid gap-3 lg:grid-cols-5">
        {workflow.map((step, index) => (
          <div key={step} className="relative rounded-2xl border border-gray-100 bg-gradient-to-br from-white to-gray-50 p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-600 text-sm font-bold text-white shadow-sm">{index + 1}</span>
              {index < workflow.length - 1 && <ArrowRight className="hidden h-4 w-4 text-sky-300 lg:block" />}
            </div>
            <p className="text-sm font-semibold leading-5 text-gray-800">{step}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function Field({ label, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</span>
      <div className="mt-1">{children}</div>
    </label>
  )
}

function FormStage({ number, title, description, children, tone = 'sky' }) {
  const tones = {
    sky: 'bg-sky-100 text-sky-700 border-sky-200',
    emerald: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    violet: 'bg-violet-100 text-violet-700 border-violet-200',
    amber: 'bg-amber-100 text-amber-700 border-amber-200'
  }

  return (
    <div className="rounded-2xl border border-gray-100 bg-gray-50/60 p-4">
      <div className="mb-4 flex items-start gap-3">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-bold ${tones[tone] || tones.sky}`}>{number}</span>
        <div>
          <h3 className="font-bold text-gray-900">{title}</h3>
          <p className="text-sm text-gray-500">{description}</p>
        </div>
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{children}</div>
    </div>
  )
}

const inputClass = 'w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-100'

function ModuleNavigation({ activeModule }) {
  const navigate = useNavigate()

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
      {moduleRoutes.map((item, index) => {
        const Icon = item.icon
        const active = item.id === activeModule
        return (
          <button
            key={item.id}
            onClick={() => navigate(item.path)}
            className={`relative overflow-hidden rounded-3xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-xl ${active ? 'border-sky-200 bg-white shadow-md ring-2 ring-sky-100' : 'border-gray-100 bg-white/90'}`}
          >
            <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${item.color}`} />
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gray-100 text-xs font-bold text-gray-600">{index + 1}</span>
                <div className={`rounded-xl bg-gradient-to-br ${item.color} p-2 shadow-sm`}>
                  <Icon className="h-5 w-5 text-white" />
                </div>
              </div>
              <ChevronRight className={`h-4 w-4 ${active ? 'text-sky-600' : 'text-gray-300'}`} />
            </div>
            <h3 className="mt-3 font-bold text-gray-900">{item.title}</h3>
            <p className="mt-1 text-xs leading-5 text-gray-500">{item.subtitle}</p>
          </button>
        )
      })}
    </div>
  )
}

function OperationalStepper({ data }) {
  const steps = [
    { label: 'Pacientes', value: data.pacientesCadastrados.length, detail: 'cadastros próprios', icon: UserRound },
    { label: 'Atendimentos', value: data.atendimentos.length, detail: 'clínica/lab/hospital', icon: Stethoscope },
    { label: 'Procedimentos', value: data.atendimentoProcedimentos.length, detail: 'itens lançados', icon: ClipboardList },
    { label: 'Lotes', value: data.lotes.length, detail: 'faturamentos gerados', icon: WalletCards }
  ]

  return (
    <div className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
      <div className="grid gap-3 md:grid-cols-4">
        {steps.map((step, index) => {
          const Icon = step.icon
          return (
            <div key={step.label} className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
              <div className="rounded-xl bg-white p-2 text-sky-600 shadow-sm"><Icon className="h-5 w-5" /></div>
              <div>
                <p className="text-xl font-bold text-gray-900">{step.value}</p>
                <p className="text-xs font-semibold text-gray-700">{step.label}</p>
                <p className="text-xs text-gray-500">{step.detail}</p>
              </div>
              {index < steps.length - 1 && <ArrowRight className="ml-auto hidden h-4 w-4 text-gray-300 md:block" />}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function AtendimentoForm({ form, setForm, unidades, convenios, pacientes, onSubmit, saving }) {
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }))
  const selectedPatient = pacientes.find((paciente) => paciente.id === form.paciente_id)

  useEffect(() => {
    if (!selectedPatient) return
    setForm((current) => ({
      ...current,
      nome: selectedPatient.nome || current.nome,
      cpf: selectedPatient.cpf || current.cpf,
      data_nascimento: selectedPatient.data_nascimento || current.data_nascimento,
      numero_carteira: selectedPatient.numero_carteira || current.numero_carteira,
      validade_carteira: selectedPatient.validade_carteira || current.validade_carteira,
      telefone: selectedPatient.telefone || current.telefone,
      email: selectedPatient.email || current.email,
      convenio_id: selectedPatient.convenio_id || current.convenio_id,
      unidade_id: selectedPatient.unidade_id || current.unidade_id
    }))
  }, [selectedPatient?.id])

  return (
    <SectionCard
      title="Abrir atendimento completo"
      description="Fluxo operacional para clínica, laboratório ou hospital organizado em quatro etapas: identificação, operação, autorização e procedimento."
      icon={UserPlus}
      tone="emerald"
      action={<button onClick={onSubmit} disabled={saving} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60">{saving ? <Loader className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar atendimento</button>}
    >
      <div className="space-y-4">
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-emerald-700">Entrada assistencial</p>
              <h3 className="mt-1 font-bold text-gray-950">Recepção → atendimento → procedimento → faturamento</h3>
              <p className="mt-1 text-sm text-gray-600">Preencha os dados mínimos para que a guia já nasça elegível para lote TISS.</p>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-xs font-semibold text-emerald-800">
              <span className="rounded-xl bg-white px-3 py-2 shadow-sm">Clínica</span>
              <span className="rounded-xl bg-white px-3 py-2 shadow-sm">Laboratório</span>
              <span className="rounded-xl bg-white px-3 py-2 shadow-sm">Hospital</span>
            </div>
          </div>
        </div>

        <FormStage number="1" title="Paciente e elegibilidade" description="Identifique o beneficiário e deixe o cadastro reutilizável para próximos atendimentos." tone="emerald">
          <Field label="Paciente existente">
            <select className={inputClass} value={form.paciente_id} onChange={(event) => update('paciente_id', event.target.value)}>
              <option value="">Cadastrar novo paciente</option>
              {pacientes.map((paciente) => <option key={paciente.id} value={paciente.id}>{paciente.nome} {paciente.numero_carteira ? `• ${paciente.numero_carteira}` : ''}</option>)}
            </select>
          </Field>
          <Field label="Nome do paciente">
            <input className={inputClass} value={form.nome} onChange={(event) => update('nome', event.target.value)} placeholder="Nome completo" />
          </Field>
          <Field label="CPF">
            <input className={inputClass} value={form.cpf} onChange={(event) => update('cpf', event.target.value)} placeholder="Somente números" />
          </Field>
          <Field label="Data de nascimento">
            <input type="date" className={inputClass} value={form.data_nascimento} onChange={(event) => update('data_nascimento', event.target.value)} />
          </Field>
          <Field label="Carteirinha">
            <input className={inputClass} value={form.numero_carteira} onChange={(event) => update('numero_carteira', event.target.value)} placeholder="Número do beneficiário" />
          </Field>
          <Field label="Validade da carteira">
            <input type="date" className={inputClass} value={form.validade_carteira} onChange={(event) => update('validade_carteira', event.target.value)} />
          </Field>
        </FormStage>

        <FormStage number="2" title="Unidade, convênio e guia" description="Defina onde ocorreu o atendimento e qual guia será cobrada no padrão TISS." tone="sky">
          <Field label="Unidade">
            <select className={inputClass} value={form.unidade_id} onChange={(event) => update('unidade_id', event.target.value)}>
              <option value="">Selecione</option>
              {unidades.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}</option>)}
            </select>
          </Field>
          <Field label="Convênio">
            <select className={inputClass} value={form.convenio_id} onChange={(event) => update('convenio_id', event.target.value)}>
              <option value="">Selecione</option>
              {convenios.map((convenio) => <option key={convenio.id} value={convenio.id}>{convenio.nome}</option>)}
            </select>
          </Field>
          <Field label="Tipo de operação">
            <select className={inputClass} value={form.tipo_unidade} onChange={(event) => update('tipo_unidade', event.target.value)}>
              <option value="clinica">Clínica/consultório</option>
              <option value="laboratorio">Laboratório/SADT</option>
              <option value="hospital">Hospital/internação</option>
            </select>
          </Field>
          <Field label="Tipo de guia">
            <select className={inputClass} value={form.tipo_guia} onChange={(event) => update('tipo_guia', event.target.value)}>
              <option value="consulta">Consulta</option>
              <option value="sadt">SP/SADT</option>
              <option value="internacao">Resumo de internação</option>
              <option value="honorario">Honorário individual</option>
            </select>
          </Field>
          <Field label="Data do atendimento">
            <input type="date" className={inputClass} value={form.data_atendimento} onChange={(event) => update('data_atendimento', event.target.value)} />
          </Field>
          <Field label="Caráter">
            <select className={inputClass} value={form.carater_atendimento} onChange={(event) => update('carater_atendimento', event.target.value)}>
              <option value="eletivo">Eletivo</option>
              <option value="urgencia">Urgência/emergência</option>
            </select>
          </Field>
        </FormStage>

        <FormStage number="3" title="Autorização e rastreabilidade" description="Informe senha, guia prestador/operadora e observações clínicas ou administrativas." tone="violet">
          <Field label="Guia prestador">
            <input className={inputClass} value={form.numero_guia_prestador} onChange={(event) => update('numero_guia_prestador', event.target.value)} placeholder="Número da guia" />
          </Field>
          <Field label="Guia operadora">
            <input className={inputClass} value={form.numero_guia_operadora} onChange={(event) => update('numero_guia_operadora', event.target.value)} placeholder="Retorno da operadora" />
          </Field>
          <Field label="Senha/autorização">
            <input className={inputClass} value={form.senha} onChange={(event) => update('senha', event.target.value)} placeholder="Senha quando exigida" />
          </Field>
          <Field label="Telefone">
            <input className={inputClass} value={form.telefone} onChange={(event) => update('telefone', event.target.value)} placeholder="Contato do paciente" />
          </Field>
          <Field label="E-mail">
            <input className={inputClass} value={form.email} onChange={(event) => update('email', event.target.value)} placeholder="email@dominio.com" />
          </Field>
          <Field label="Observações">
            <input className={inputClass} value={form.observacoes} onChange={(event) => update('observacoes', event.target.value)} placeholder="Informações clínicas/administrativas" />
          </Field>
        </FormStage>

        <FormStage number="4" title="Procedimento faturável" description="Lance o primeiro item executado para alimentar procedimentos e lote de faturamento." tone="amber">
          <Field label="Tabela">
            <input className={inputClass} value={form.codigo_tabela} onChange={(event) => update('codigo_tabela', event.target.value)} placeholder="22" />
          </Field>
          <Field label="Código procedimento">
            <input className={inputClass} value={form.codigo_procedimento} onChange={(event) => update('codigo_procedimento', event.target.value)} placeholder="Código TUSS" />
          </Field>
          <Field label="Descrição procedimento" className="xl:col-span-1">
            <input className={inputClass} value={form.descricao} onChange={(event) => update('descricao', event.target.value)} placeholder="Descrição do item executado" />
          </Field>
          <Field label="Quantidade">
            <input type="number" min="0" step="0.01" className={inputClass} value={form.quantidade} onChange={(event) => update('quantidade', event.target.value)} />
          </Field>
          <Field label="Valor unitário">
            <input type="number" min="0" step="0.01" className={inputClass} value={form.valor_unitario} onChange={(event) => update('valor_unitario', event.target.value)} />
          </Field>
          <div className="rounded-xl border border-amber-100 bg-white p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Total previsto</p>
            <p className="mt-1 text-xl font-bold text-gray-950">{currency.format((Number(form.quantidade) || 0) * (Number(form.valor_unitario) || 0))}</p>
          </div>
        </FormStage>
      </div>
    </SectionCard>
  )
}

function AtendimentoModule({ data, unidades, convenios, form, setForm, onSubmit, saving }) {
  const atendimentos = data.atendimentos.slice(0, 12)
  const legacyGuias = data.guias.slice(0, 6)

  return (
    <div className="space-y-6">
      <AtendimentoForm form={form} setForm={setForm} unidades={unidades} convenios={convenios} pacientes={data.pacientesCadastrados} onSubmit={onSubmit} saving={saving} />

      <SectionCard title="Fila operacional de atendimentos" description="Atendimentos abertos no fluxo clínico/laboratorial/hospitalar até o fechamento para faturamento." icon={HeartPulse} tone="emerald">
        {atendimentos.length === 0 ? (
          <EmptyState title="Nenhum atendimento aberto pelo módulo" description="Cadastre o primeiro atendimento acima para iniciar a jornada do paciente até o faturamento TISS." />
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            {atendimentos.map((item) => {
              const paciente = item.tiss_pacientes
              return (
                <div key={item.id} className="rounded-2xl border border-gray-100 p-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-mono text-sm font-bold text-gray-900">{item.numero_guia_prestador || item.numero_guia_operadora || 'Sem guia'}</span>
                    <StatusBadge variant={item.status === 'faturado' ? 'green' : item.status === 'executado' ? 'blue' : 'amber'}>{normalizeStatus(item.status)}</StatusBadge>
                  </div>
                  <h3 className="mt-4 font-bold text-gray-900">{paciente?.nome || 'Paciente não vinculado'}</h3>
                  <p className="mt-1 text-sm text-gray-500">{normalizeStatus(item.tipo_unidade)} • {normalizeStatus(item.tipo_guia)} • {formatDate(item.data_atendimento)}</p>
                  <p className="mt-1 text-sm text-gray-500">Carteira {paciente?.numero_carteira || '-'} • Senha {item.senha || '-'}</p>
                  <div className="mt-4 flex items-center justify-between text-sm font-semibold text-gray-900">
                    <span>{getConvenioName(item)}</span>
                    <span>{currency.format(getAtendimentoValor(item, data.atendimentoProcedimentos))}</span>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Guias importadas por XML" description="Atendimentos que já chegaram por XML TISS continuam visíveis para conciliação e histórico." icon={FileCode2} tone="sky">
        {legacyGuias.length === 0 ? (
          <EmptyState title="Nenhuma guia XML importada" description="Importe XML em uma conciliação para cruzar os atendimentos lançados manualmente com os arquivos TISS recebidos/enviados." />
        ) : (
          <div className="grid gap-4 lg:grid-cols-3">
            {legacyGuias.map((item) => (
              <div key={item.id} className="rounded-2xl border border-gray-100 p-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-sm font-bold text-gray-900">{getValue(item.numero_guia_prestador, item.numero_guia_operadora, item.numero_guia, 'Sem guia')}</span>
                  <StatusBadge variant={item.senha ? 'green' : 'amber'}>{item.senha ? `Senha ${item.senha}` : 'Sem senha'}</StatusBadge>
                </div>
                <h3 className="mt-4 font-bold text-gray-900">Carteira {item.numero_carteira || '-'}</h3>
                <p className="mt-1 text-sm text-gray-500">Solicitação: {formatDate(getValue(item.data_solicitacao, item.data_autorizacao, item.created_at))}</p>
                <p className="mt-1 text-sm text-gray-500">Valor: {currency.format(Number(getValue(item.valor_informado_guia, item.valor_total_guia, 0)) || 0)}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  )
}

function PacientesModule({ pacientes }) {
  return (
    <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
      <SectionCard title="Cadastro desde a recepção" description="Pacientes podem nascer no atendimento operacional ou vir importados por guia XML TISS." icon={UserRound} tone="violet">
        <div className="space-y-4 text-sm text-gray-600">
          <div className="rounded-xl bg-violet-50 p-4 text-violet-800">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0" />
              <p>Para clínica, laboratório e hospital, o cadastro guarda dados administrativos necessários para autorização, execução e cobrança.</p>
            </div>
          </div>
          <div className="grid gap-3">
            {['Dados pessoais e contato', 'Convênio e número da carteirinha', 'Vínculo com unidade de atendimento', 'Histórico de guias, senhas e faturamento'].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-xl border border-gray-100 p-3">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span className="font-medium text-gray-700">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>
      <SectionCard title="Beneficiários reais" description="Cadastros operacionais e beneficiários agrupados por carteirinha importada." icon={Users} tone="violet">
        {pacientes.length === 0 ? (
          <EmptyState title="Nenhum beneficiário encontrado" description="Abra um atendimento ou importe guias com número de carteirinha para alimentar o cadastro de pacientes." />
        ) : (
          <div className="space-y-3">
            {pacientes.slice(0, 20).map((patient) => (
              <div key={patient.id || patient.numero_carteira} className="flex flex-col gap-3 rounded-2xl border border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-bold text-gray-900">{patient.nome || `Carteira ${patient.numero_carteira}`}</h3>
                  <p className="text-sm text-gray-500">Carteira {patient.numero_carteira || '-'} • {patient.guias || 0} atendimento(s)/guia(s) • {patient.autorizacoes || 0} senha(s)</p>
                  <p className="mt-1 text-xs text-gray-400">Origem: {patient.origem} • Último evento: {formatDate(patient.ultimaData)}</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-bold text-gray-900">{currency.format(patient.valor || 0)}</p>
                  <StatusBadge variant="purple">{patient.convenios || 0} convênio(s)</StatusBadge>
                </div>
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  )
}

function ProcedimentosModule({ procedimentos }) {
  return (
    <SectionCard
      title="Procedimentos executados"
      description="Catálogo real consolidado a partir de atendimentos lançados e procedimentos importados de guias TISS."
      icon={PackagePlus}
      tone="amber"
      action={<button className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"><Filter className="h-4 w-4" /> Dados do período</button>}
    >
      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <input className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100" placeholder="Busca visual sobre dados carregados" readOnly />
        </div>
      </div>
      {procedimentos.length === 0 ? (
        <EmptyState title="Nenhum procedimento real encontrado" description="Lance procedimentos no atendimento ou importe guias TISS com procedimentos para consolidar códigos, quantidades e valores." />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {procedimentos.slice(0, 12).map((procedure) => (
            <div key={`${procedure.codigo}-${procedure.descricao}-${procedure.origem}`} className="rounded-2xl border border-gray-100 p-4">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-gray-100 px-2 py-1 font-mono text-xs font-bold text-gray-700">{procedure.codigo}</span>
                <StatusBadge variant="gray">Tabela {procedure.tabela}</StatusBadge>
              </div>
              <h3 className="mt-4 min-h-12 font-bold text-gray-900">{procedure.descricao}</h3>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-gray-500">{procedure.quantidade} exec. • {procedure.guias} origem(ns)</span>
                <span className="font-bold text-gray-900">{currency.format(procedure.valor)}</span>
              </div>
              <p className="mt-2 text-xs text-gray-400">{procedure.origem}</p>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  )
}

function FaturamentoModule({ data, onGenerateLote, generatingLote }) {
  const navigate = useNavigate()
  const faturaveis = data.atendimentos.filter((atendimento) => ['executado', 'aberto'].includes(atendimento.status) && !atendimento.lote_id)

  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
      <SectionCard
        title="Atendimentos prontos para faturar"
        description="Gere lote TISS a partir dos atendimentos cadastrados e executados no fluxo operacional."
        icon={FileSpreadsheet}
        tone="sky"
        action={<button onClick={onGenerateLote} disabled={generatingLote || faturaveis.length === 0} className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-60">{generatingLote ? <Loader className="h-4 w-4 animate-spin" /> : <FilePlus2 className="h-4 w-4" />} Gerar lote</button>}
      >
        {faturaveis.length === 0 ? (
          <EmptyState
            title="Nenhum atendimento pronto para faturar"
            description="Abra atendimentos com paciente, convênio e procedimento. Depois gere o lote TISS por competência."
            action={<button onClick={() => navigate('/tiss/atendimento')} className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white">Abrir atendimento</button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100 text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                  <th className="pb-3">Guia/Atendimento</th>
                  <th className="pb-3">Paciente</th>
                  <th className="pb-3">Convênio</th>
                  <th className="pb-3">Operação</th>
                  <th className="pb-3">Valor</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {faturaveis.map((atendimento) => (
                  <tr key={atendimento.id} className="text-gray-700">
                    <td className="py-4 font-semibold text-gray-900">
                      {atendimento.numero_guia_prestador || atendimento.numero_guia_operadora || atendimento.id.slice(0, 8)}
                      <p className="text-xs font-normal text-gray-500">{formatDate(atendimento.data_atendimento)} • Senha {atendimento.senha || '-'}</p>
                    </td>
                    <td className="py-4">{atendimento.tiss_pacientes?.nome || '-'}</td>
                    <td className="py-4">{getConvenioName(atendimento)}</td>
                    <td className="py-4">{normalizeStatus(atendimento.tipo_unidade)} / {normalizeStatus(atendimento.tipo_guia)}</td>
                    <td className="py-4 font-semibold">{currency.format(getAtendimentoValor(atendimento, data.atendimentoProcedimentos))}</td>
                    <td className="py-4"><StatusBadge variant="amber">{normalizeStatus(atendimento.status)}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Lotes gerados" description="Faturamentos criados pelo módulo antes do envio/retorno da operadora." icon={ListChecks} tone="emerald">
        {data.lotes.length === 0 ? (
          <EmptyState title="Nenhum lote gerado" description="Depois de gerar o primeiro lote, acompanhe competência, valor, protocolo e quantidade de guias aqui." />
        ) : (
          <div className="space-y-3">
            {data.lotes.slice(0, 10).map((lote) => (
              <div key={lote.id} className="rounded-xl border border-gray-100 p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-bold text-gray-900">{lote.numero_lote}</p>
                  <StatusBadge variant={lote.status === 'pago' ? 'green' : 'blue'}>{normalizeStatus(lote.status)}</StatusBadge>
                </div>
                <p className="mt-1 text-sm text-gray-500">Competência {lote.competencia} • {lote.quantidade_guias} guia(s)</p>
                <p className="mt-2 font-bold text-gray-900">{currency.format(Number(lote.valor_total || 0))}</p>
                <p className="mt-1 text-xs text-gray-400">Protocolo: {lote.protocolo || 'aguardando envio'}</p>
              </div>
            ))}
          </div>
        )}
      </SectionCard>

      <SectionCard title="Conciliações/XML importados" description="Histórico real existente no módulo de conciliações continua disponível." icon={FileText} tone="violet">
        {data.conciliacoes.length === 0 ? (
          <EmptyState title="Nenhuma conciliação importada" description="Além do fluxo operacional, você pode importar XML TISS em Conciliações para cruzamento de retorno e glosas." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100 text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                  <th className="pb-3">Conciliação</th>
                  <th className="pb-3">Convênio</th>
                  <th className="pb-3">Valor cobrado</th>
                  <th className="pb-3">Protocolo</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.conciliacoes.slice(0, 8).map((conciliacao) => (
                  <tr key={conciliacao.id} className="text-gray-700">
                    <td className="py-4 font-semibold text-gray-900">{conciliacao.numero_lote || conciliacao.pre_nota || conciliacao.id}</td>
                    <td className="py-4">{getConvenioName(conciliacao)}</td>
                    <td className="py-4 font-semibold">{currency.format(Number(conciliacao.valor_cobrado || 0))}</td>
                    <td className="py-4">{conciliacao.protocolo || '-'}</td>
                    <td className="py-4"><StatusBadge variant={conciliacao.status === 'conciliada' ? 'green' : conciliacao.status === 'cancelada' ? 'rose' : 'amber'}>{normalizeStatus(conciliacao.status)}</StatusBadge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>
    </div>
  )
}

function TabelasModule({ convenios, procedimentos, guias, unidades }) {
  const usedTableCodes = Array.from(new Set(procedimentos.map((item) => item.tabela).filter(Boolean)))
  const usedTypes = Array.from(new Set(guias.map((guia) => guia.tipo_atendimento).filter(Boolean)))

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
      <SectionCard title="Parametrizações reais" description="Unidades, convênios, registros ANS e códigos utilizados nos atendimentos/guias." icon={Database} tone="rose">
        {convenios.length === 0 && unidades.length === 0 && usedTableCodes.length === 0 ? (
          <EmptyState title="Sem parametrizações reais para exibir" description="Cadastre convênios/unidades e lance atendimentos para visualizar registros ANS, tabelas usadas e domínios efetivamente recebidos." />
        ) : (
          <div className="space-y-3">
            {unidades.map((unidade) => (
              <div key={unidade.id} className="rounded-2xl border border-gray-100 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Unidade de atendimento</p>
                <h3 className="font-bold text-gray-900">{unidade.nome}</h3>
                <p className="mt-1 text-sm text-gray-500">{unidade.tipo || 'tipo não informado'} • {unidade.cidade || '-'} / {unidade.uf || '-'}</p>
              </div>
            ))}
            {convenios.map((convenio) => (
              <div key={convenio.id} className="rounded-2xl border border-gray-100 p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Convênio cadastrado</p>
                    <h3 className="font-bold text-gray-900">{convenio.nome}</h3>
                    <p className="mt-1 text-sm text-gray-500">Código ANS: {convenio.codigo_ans || '-'} • Registro ANS: {convenio.registro_ans || '-'}</p>
                  </div>
                  <StatusBadge variant={convenio.status === 'ativo' ? 'green' : 'gray'}>{normalizeStatus(convenio.status)}</StatusBadge>
                </div>
              </div>
            ))}
            {usedTableCodes.length > 0 && (
              <div className="rounded-2xl border border-sky-100 bg-sky-50 p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-sky-700">Tabelas usadas nas guias</p>
                <p className="mt-2 font-mono text-sm font-bold text-sky-900">{usedTableCodes.join(', ')}</p>
              </div>
            )}
          </div>
        )}
      </SectionCard>
      <SectionCard title="Referência de domínios TISS" description="Domínios esperados e onde o sistema captura esses dados reais." icon={ShieldCheck} tone="sky">
        <div className="space-y-4 text-sm text-gray-600">
          <div className="rounded-xl bg-sky-50 p-4 text-sky-800">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0" />
              <p>Os domínios abaixo são referências de parametrização para validar os dados reais lançados no atendimento ou importados via XML TISS.</p>
            </div>
          </div>
          <div className="grid gap-3">
            {tableReference.map((item) => (
              <div key={item.codigo} className="rounded-xl border border-gray-100 p-3">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-bold text-gray-900">Tabela {item.codigo}</span>
                  <StatusBadge variant={usedTableCodes.includes(item.codigo) || usedTypes.length > 0 ? 'green' : 'gray'}>{item.origem}</StatusBadge>
                </div>
                <p className="mt-1 text-gray-600">{item.nome}</p>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>
    </div>
  )
}

function ModuleContent({ activeModule, data, unidades, convenios, form, setForm, onSubmit, saving, onGenerateLote, generatingLote }) {
  if (activeModule === 'atendimento') return <AtendimentoModule data={data} unidades={unidades} convenios={convenios} form={form} setForm={setForm} onSubmit={onSubmit} saving={saving} />
  if (activeModule === 'pacientes') return <PacientesModule pacientes={data.pacientes} />
  if (activeModule === 'procedimentos') return <ProcedimentosModule procedimentos={data.procedimentos} />
  if (activeModule === 'tabelas') return <TabelasModule convenios={convenios} procedimentos={data.procedimentos} guias={data.guias} unidades={unidades} />
  return <FaturamentoModule data={data} onGenerateLote={onGenerateLote} generatingLote={generatingLote} />
}

export default function FaturamentoTiss() {
  const { modulo } = useParams()
  const navigate = useNavigate()
  const { tenantAtual, unidades } = useTenant()
  const activeModule = moduleRoutes.some((item) => item.id === modulo) ? modulo : 'atendimento'
  const activeInfo = moduleRoutes.find((item) => item.id === activeModule)
  const ActiveIcon = activeInfo.icon
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [generatingLote, setGeneratingLote] = useState(false)
  const [error, setError] = useState(null)
  const [form, setForm] = useState(initialAtendimentoForm)
  const [data, setData] = useState({
    conciliacoes: [],
    guias: [],
    glosas: [],
    convenios: [],
    pacientes: [],
    pacientesCadastrados: [],
    atendimentos: [],
    atendimentoProcedimentos: [],
    procedimentos: [],
    lotes: []
  })

  const loadData = async () => {
    if (!tenantAtual?.id) return

    setLoading(true)
    setError(null)

    try {
      const [conciliacoesResult, guiasResult, glosasResult, conveniosResult, pacientesResult, atendimentosResult, procedimentosResult, lotesResult] = await Promise.all([
        supabase
          .from('conciliacoes')
          .select('*, unidades(nome), convenios(nome)')
          .eq('tenant_id', tenantAtual.id)
          .order('created_at', { ascending: false })
          .limit(100),
        supabase
          .from('guias_tiss')
          .select('*')
          .eq('tenant_id', tenantAtual.id)
          .order('created_at', { ascending: false })
          .limit(500),
        supabase
          .from('glosas')
          .select('*')
          .eq('tenant_id', tenantAtual.id)
          .limit(500),
        supabase
          .from('convenios')
          .select('id, nome, codigo_ans, registro_ans, tipo, status')
          .eq('tenant_id', tenantAtual.id)
          .order('nome'),
        supabase
          .from('tiss_pacientes')
          .select('*')
          .eq('tenant_id', tenantAtual.id)
          .order('created_at', { ascending: false })
          .limit(500),
        supabase
          .from('tiss_atendimentos')
          .select('*, tiss_pacientes(nome, numero_carteira), unidades(nome), convenios(nome)')
          .eq('tenant_id', tenantAtual.id)
          .order('created_at', { ascending: false })
          .limit(500),
        supabase
          .from('tiss_atendimento_procedimentos')
          .select('*')
          .eq('tenant_id', tenantAtual.id)
          .order('created_at', { ascending: false })
          .limit(1000),
        supabase
          .from('tiss_lotes_faturamento')
          .select('*, unidades(nome), convenios(nome)')
          .eq('tenant_id', tenantAtual.id)
          .order('created_at', { ascending: false })
          .limit(100)
      ])

      const firstError = conciliacoesResult.error || guiasResult.error || glosasResult.error || conveniosResult.error || pacientesResult.error || atendimentosResult.error || procedimentosResult.error || lotesResult.error
      if (firstError) throw firstError

      const guias = guiasResult.data || []
      const pacientesCadastrados = pacientesResult.data || []
      const atendimentos = atendimentosResult.data || []
      const atendimentoProcedimentos = procedimentosResult.data || []
      const pacientesXml = extractPacientesFromGuias(guias)
      const procedimentosXml = extractProcedimentosFromGuias(guias)

      setData({
        conciliacoes: conciliacoesResult.data || [],
        guias,
        glosas: glosasResult.data || [],
        convenios: conveniosResult.data || [],
        pacientesCadastrados,
        atendimentos,
        atendimentoProcedimentos,
        lotes: lotesResult.data || [],
        pacientes: mergePacientes(pacientesCadastrados, pacientesXml, atendimentos, atendimentoProcedimentos),
        procedimentos: mergeProcedimentos(atendimentoProcedimentos, procedimentosXml)
      })
    } catch (loadError) {
      console.error('Erro ao carregar dados reais TISS:', loadError)
      setError(loadError.message || 'Erro ao carregar dados reais do faturamento TISS.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [tenantAtual?.id])

  const handleCreateAtendimento = async () => {
    if (!tenantAtual?.id) return
    if (!form.nome.trim() && !form.paciente_id) {
      notify.error('Informe ou selecione o paciente.')
      return
    }
    if (!form.convenio_id) {
      notify.error('Selecione o convênio do atendimento.')
      return
    }
    if (!form.codigo_procedimento.trim() || !form.descricao.trim()) {
      notify.error('Informe o procedimento executado.')
      return
    }

    setSaving(true)

    try {
      let pacienteId = form.paciente_id

      if (!pacienteId) {
        const { data: paciente, error: pacienteError } = await supabase
          .from('tiss_pacientes')
          .insert({
            tenant_id: tenantAtual.id,
            unidade_id: form.unidade_id || null,
            convenio_id: form.convenio_id || null,
            nome: form.nome.trim(),
            cpf: form.cpf || null,
            data_nascimento: form.data_nascimento || null,
            numero_carteira: form.numero_carteira || null,
            validade_carteira: form.validade_carteira || null,
            telefone: form.telefone || null,
            email: form.email || null,
            status: 'ativo'
          })
          .select()
          .single()

        if (pacienteError) throw pacienteError
        pacienteId = paciente.id
      }

      const quantidade = Number(form.quantidade) || 1
      const valorUnitario = Number(form.valor_unitario) || 0
      const valorTotal = quantidade * valorUnitario

      const { data: atendimento, error: atendimentoError } = await supabase
        .from('tiss_atendimentos')
        .insert({
          tenant_id: tenantAtual.id,
          paciente_id: pacienteId,
          unidade_id: form.unidade_id || null,
          convenio_id: form.convenio_id || null,
          tipo_unidade: form.tipo_unidade,
          tipo_guia: form.tipo_guia,
          numero_guia_prestador: form.numero_guia_prestador || null,
          numero_guia_operadora: form.numero_guia_operadora || null,
          senha: form.senha || null,
          data_atendimento: form.data_atendimento || new Date().toISOString().split('T')[0],
          carater_atendimento: form.carater_atendimento,
          tipo_atendimento: form.tipo_atendimento,
          status: 'executado',
          observacoes: form.observacoes || null,
          valor_total: valorTotal
        })
        .select()
        .single()

      if (atendimentoError) throw atendimentoError

      const { error: procedimentoError } = await supabase
        .from('tiss_atendimento_procedimentos')
        .insert({
          tenant_id: tenantAtual.id,
          atendimento_id: atendimento.id,
          codigo_tabela: form.codigo_tabela || '22',
          codigo_procedimento: form.codigo_procedimento.trim(),
          descricao: form.descricao.trim(),
          quantidade,
          valor_unitario: valorUnitario,
          valor_total: valorTotal,
          status: 'executado'
        })

      if (procedimentoError) throw procedimentoError

      notify.success('Atendimento criado e pronto para faturamento.')
      setForm(initialAtendimentoForm)
      await loadData()
      navigate('/tiss/faturamento')
    } catch (createError) {
      console.error('Erro ao criar atendimento TISS:', createError)
      notify.error(createError.message || 'Erro ao criar atendimento.')
    } finally {
      setSaving(false)
    }
  }

  const handleGenerateLote = async () => {
    if (!tenantAtual?.id) return

    const faturaveis = data.atendimentos.filter((atendimento) => ['executado', 'aberto'].includes(atendimento.status) && !atendimento.lote_id)
    if (faturaveis.length === 0) {
      notify.error('Não há atendimentos prontos para faturar.')
      return
    }

    setGeneratingLote(true)

    try {
      const competencia = new Date().toISOString().slice(0, 7)
      const first = faturaveis[0]
      const total = faturaveis.reduce((sum, atendimento) => sum + getAtendimentoValor(atendimento, data.atendimentoProcedimentos), 0)
      const numeroLote = `TISS-${competencia.replace('-', '')}-${String(data.lotes.length + 1).padStart(4, '0')}`

      const { data: lote, error: loteError } = await supabase
        .from('tiss_lotes_faturamento')
        .insert({
          tenant_id: tenantAtual.id,
          unidade_id: first.unidade_id || null,
          convenio_id: first.convenio_id || null,
          numero_lote: numeroLote,
          competencia,
          status: 'gerado',
          quantidade_guias: faturaveis.length,
          valor_total: total,
          metadata: { atendimento_ids: faturaveis.map((atendimento) => atendimento.id) }
        })
        .select()
        .single()

      if (loteError) throw loteError

      const { error: updateError } = await supabase
        .from('tiss_atendimentos')
        .update({ lote_id: lote.id, status: 'faturado', updated_at: new Date().toISOString() })
        .in('id', faturaveis.map((atendimento) => atendimento.id))

      if (updateError) throw updateError

      notify.success(`Lote ${numeroLote} gerado com ${faturaveis.length} guia(s).`)
      await loadData()
    } catch (loteError) {
      console.error('Erro ao gerar lote TISS:', loteError)
      notify.error(loteError.message || 'Erro ao gerar lote TISS.')
    } finally {
      setGeneratingLote(false)
    }
  }

  const totals = useMemo(() => {
    const totalFaturadoConciliacoes = data.conciliacoes.reduce((sum, item) => sum + (Number(item.valor_cobrado) || 0), 0)
    const totalLotes = data.lotes.reduce((sum, item) => sum + (Number(item.valor_total) || 0), 0)
    const totalRecebido = data.conciliacoes.reduce((sum, item) => sum + (Number(item.valor_pago) || 0), 0)
    const totalGlosas = data.glosas.reduce((sum, item) => sum + (Number(item.valor) || Number(item.valor_glosa) || 0), 0)
    const guiasSemSenha = [...data.guias.filter((guia) => !guia.senha), ...data.atendimentos.filter((atendimento) => !atendimento.senha)].length
    return {
      totalFaturado: totalFaturadoConciliacoes + totalLotes,
      totalRecebido,
      totalGlosas,
      guiasSemSenha,
      totalGuias: data.guias.length + data.atendimentos.length
    }
  }, [data])

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-sky-50/40 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-sky-700 via-indigo-700 to-violet-700 shadow-xl">
          <div className="grid gap-6 p-6 text-white lg:grid-cols-[1fr_0.65fr] lg:p-8">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide backdrop-blur">
                <BadgeCheck className="h-4 w-4" /> Jornada clínica/laboratorial/hospitalar • Padrão TISS ANS
              </div>
              <div className="mt-5 flex items-start gap-4">
                <div className={`rounded-2xl bg-gradient-to-br ${activeInfo.color} p-4 shadow-lg ring-1 ring-white/20`}>
                  <ActiveIcon className="h-7 w-7 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{activeInfo.title}</h1>
                  <p className="mt-2 max-w-3xl text-sm leading-6 text-sky-100 md:text-base">Fluxo completo para operar uma clínica, laboratório ou hospital: cadastro do paciente, abertura do atendimento, autorização, procedimentos, lote TISS, protocolo, retorno e conciliação.</p>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <button onClick={() => navigate('/tiss/atendimento')} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-sky-700 shadow-sm hover:bg-sky-50"><UserPlus className="h-4 w-4" /> Novo atendimento</button>
                <button onClick={() => navigate('/tiss/faturamento')} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/20 hover:bg-white/15"><Send className="h-4 w-4" /> Gerar faturamento</button>
                <button onClick={() => navigate('/conciliacao/nova')} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/20 hover:bg-white/15"><Download className="h-4 w-4" /> Importar XML</button>
                <button onClick={loadData} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/20 hover:bg-white/15"><RefreshCw className="h-4 w-4" /> Recarregar</button>
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/20 backdrop-blur">
              <h2 className="flex items-center gap-2 font-bold"><Layers className="h-5 w-5" /> Esteira operacional</h2>
              <div className="mt-4 space-y-3">
                {['Cadastro', 'Atendimento', 'Procedimentos', 'Lote TISS', 'Retorno/Glosa'].map((item, index) => (
                  <div key={item} className="flex items-center gap-3 text-sm text-sky-50">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 font-bold">{index + 1}</span>
                    <span>{item}</span>
                    {index < 4 && <ArrowRight className="ml-auto h-4 w-4 text-sky-200" />}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <ClinicalFlowBanner />
        <ModuleNavigation activeModule={activeModule} />
        <OperationalStepper data={data} />

        {error && (
          <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-700">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">Não foi possível carregar todo o fluxo TISS.</p>
                <p className="mt-1">{error}</p>
                <p className="mt-1 text-xs">Verifique se a migration `2026-05-29_tiss_clinical_billing_workflow.sql` foi aplicada no Supabase.</p>
              </div>
            </div>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard title="Faturado real" value={currency.format(totals.totalFaturado)} detail={`${data.lotes.length} lote(s) + ${data.conciliacoes.length} conciliação(ões)`} icon={CreditCard} tone="from-sky-500 to-indigo-500" />
          <StatCard title="Guias/atendimentos" value={totals.totalGuias} detail="Atendimentos + guias_tiss" icon={FileText} tone="from-emerald-500 to-teal-500" />
          <StatCard title="Glosas reais" value={currency.format(totals.totalGlosas)} detail={`${data.glosas.length} registro(s)`} icon={AlertTriangle} tone="from-amber-500 to-orange-500" />
          <StatCard title="Recebido" value={currency.format(totals.totalRecebido)} detail={`${totals.guiasSemSenha} guia(s) sem senha`} icon={Lock} tone="from-violet-500 to-purple-500" />
        </div>

        {loading ? (
          <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-sm">
            <Loader className="mx-auto h-8 w-8 animate-spin text-sky-600" />
            <p className="mt-3 font-semibold text-gray-900">Carregando jornada real TISS...</p>
            <p className="mt-1 text-sm text-gray-500">Consultando pacientes, atendimentos, procedimentos, lotes, conciliações, guias, convênios e glosas do tenant atual.</p>
          </div>
        ) : (
          <ModuleContent
            activeModule={activeModule}
            data={data}
            unidades={unidades || []}
            convenios={data.convenios}
            form={form}
            setForm={setForm}
            onSubmit={handleCreateAtendimento}
            saving={saving}
            onGenerateLote={handleGenerateLote}
            generatingLote={generatingLote}
          />
        )}

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <BookOpen className="h-6 w-6 text-sky-600" />
            <h3 className="mt-3 font-bold text-gray-900">Operação desde a recepção</h3>
            <p className="mt-2 text-sm text-gray-500">O atendimento nasce com paciente, convênio, carteirinha, guia e unidade, sem depender de dados demonstrativos.</p>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <FileCode2 className="h-6 w-6 text-indigo-600" />
            <h3 className="mt-3 font-bold text-gray-900">Compatível com XML TISS</h3>
            <p className="mt-2 text-sm text-gray-500">Além dos lançamentos operacionais, XMLs importados continuam alimentando guias, procedimentos e conciliações.</p>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <Building2 className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 font-bold text-gray-900">Clínica, laboratório e hospital</h3>
            <p className="mt-2 text-sm text-gray-500">O tipo de operação controla consulta, SP/SADT, internação e honorários até o fechamento do lote.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
