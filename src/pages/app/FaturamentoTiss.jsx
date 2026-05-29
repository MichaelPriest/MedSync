import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  CalendarDays,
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
  Lock,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Stethoscope,
  Table2,
  UserRound,
  Users,
  WalletCards
} from 'lucide-react'

const currency = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

const moduleRoutes = [
  {
    id: 'faturamento',
    title: 'Faturamento TISS',
    subtitle: 'Lotes, guias, XML e protocolo de cobrança',
    path: '/tiss/faturamento',
    icon: WalletCards,
    color: 'from-sky-500 to-indigo-500'
  },
  {
    id: 'atendimento',
    title: 'Atendimento',
    subtitle: 'Elegibilidade, autorizações e execução assistencial',
    path: '/tiss/atendimento',
    icon: Stethoscope,
    color: 'from-emerald-500 to-teal-500'
  },
  {
    id: 'pacientes',
    title: 'Cadastro de Pacientes',
    subtitle: 'Beneficiários, carteirinha e dados LGPD',
    path: '/tiss/pacientes',
    icon: Users,
    color: 'from-violet-500 to-purple-500'
  },
  {
    id: 'procedimentos',
    title: 'Procedimentos',
    subtitle: 'Itens TUSS, pacotes e composição de cobrança',
    path: '/tiss/procedimentos',
    icon: ClipboardList,
    color: 'from-amber-500 to-orange-500'
  },
  {
    id: 'tabelas',
    title: 'Tabelas TISS/ANS',
    subtitle: 'Domínios, TUSS e regras por convênio',
    path: '/tiss/tabelas',
    icon: Table2,
    color: 'from-rose-500 to-pink-500'
  }
]

const batches = [
  { lote: 'LT-2026-00091', convenio: 'Unimed Nacional', guias: 48, valor: 182450.9, status: 'Validado', xml: 'Pronto para envio' },
  { lote: 'LT-2026-00092', convenio: 'Bradesco Saúde', guias: 31, valor: 97420.5, status: 'Em digitação', xml: 'Pendências cadastrais' },
  { lote: 'LT-2026-00093', convenio: 'SulAmérica', guias: 27, valor: 64110.35, status: 'Enviado', xml: 'Protocolo aguardando retorno' }
]

const patients = [
  { nome: 'Marina Alves', carteira: '0067 889920 01', plano: 'Executivo', nascimento: '14/03/1984', status: 'Elegível' },
  { nome: 'Roberto Lima', carteira: '9912 107733 09', plano: 'Essencial', nascimento: '22/09/1971', status: 'Autorização obrigatória' },
  { nome: 'Helena Souza', carteira: '4410 320088 04', plano: 'Premium', nascimento: '07/12/1992', status: 'Elegível' }
]

const procedures = [
  { codigo: '10101012', descricao: 'Consulta em consultório', tabela: 'TUSS', porte: '1A', valor: 180 },
  { codigo: '40304361', descricao: 'Hemograma completo', tabela: 'TUSS', porte: 'SADT', valor: 38.5 },
  { codigo: '30602019', descricao: 'Tratamento cirúrgico ambulatorial', tabela: 'TUSS', porte: '5B', valor: 2450 }
]

const appointments = [
  { horario: '08:30', paciente: 'Marina Alves', guia: 'Consulta', autorizacao: 'Pré-autorizada', etapa: 'Em atendimento' },
  { horario: '10:15', paciente: 'Roberto Lima', guia: 'SP/SADT', autorizacao: 'Solicitar senha', etapa: 'Triagem' },
  { horario: '14:00', paciente: 'Helena Souza', guia: 'Internação', autorizacao: 'Autorizada', etapa: 'Executado' }
]

const ansTables = [
  { codigo: '22', nome: 'Terminologia de procedimentos e eventos em saúde', uso: 'Itens assistenciais/TUSS', revisao: 'Mar/2026' },
  { codigo: '32', nome: 'Tipo de atendimento', uso: 'Guia de consulta e SP/SADT', revisao: 'Mar/2026' },
  { codigo: '48', nome: 'Unidade da Federação', uso: 'Endereços e identificação', revisao: 'Mar/2026' },
  { codigo: '64', nome: 'Forma de envio assistencial para ANS', uso: 'Monitoramento assistencial', revisao: 'Mar/2026' }
]

const workflow = [
  'Cadastrar paciente e validar carteirinha',
  'Registrar atendimento, guia, senha e executante',
  'Selecionar procedimentos TUSS e regras do convênio',
  'Conferir lote, gerar XML TISS e assinar/envio',
  'Importar retorno, conciliar pagamento e tratar glosas'
]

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

function SectionCard({ title, description, icon: Icon, children, action }) {
  return (
    <section className="rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="flex flex-col gap-4 border-b border-gray-100 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-sky-50 p-2 text-sky-600">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-900">{title}</h2>
            <p className="text-sm text-gray-500">{description}</p>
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
    gray: 'bg-gray-50 text-gray-700 border-gray-100'
  }

  return <span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${variants[variant]}`}>{children}</span>
}

function ModuleNavigation({ activeModule }) {
  const navigate = useNavigate()

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
      {moduleRoutes.map((item) => {
        const Icon = item.icon
        const active = item.id === activeModule
        return (
          <button
            key={item.id}
            onClick={() => navigate(item.path)}
            className={`rounded-2xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-lg ${active ? 'border-sky-200 bg-sky-50 shadow-sm' : 'border-gray-100 bg-white'}`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className={`rounded-xl bg-gradient-to-br ${item.color} p-2 shadow-sm`}>
                <Icon className="h-5 w-5 text-white" />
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

function FaturamentoModule() {
  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
      <SectionCard
        title="Lotes de cobrança"
        description="Controle operacional de guias, validações e XML no padrão TISS ANS."
        icon={FileSpreadsheet}
        action={<button className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700"><FilePlus2 className="h-4 w-4" /> Novo lote</button>}
      >
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-100 text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                <th className="pb-3">Lote</th>
                <th className="pb-3">Convênio</th>
                <th className="pb-3">Guias</th>
                <th className="pb-3">Valor</th>
                <th className="pb-3">Status</th>
                <th className="pb-3">XML</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {batches.map((batch) => (
                <tr key={batch.lote} className="text-gray-700">
                  <td className="py-4 font-semibold text-gray-900">{batch.lote}</td>
                  <td className="py-4">{batch.convenio}</td>
                  <td className="py-4">{batch.guias}</td>
                  <td className="py-4 font-semibold">{currency.format(batch.valor)}</td>
                  <td className="py-4"><StatusBadge variant={batch.status === 'Validado' ? 'green' : batch.status === 'Enviado' ? 'purple' : 'amber'}>{batch.status}</StatusBadge></td>
                  <td className="py-4 text-gray-500">{batch.xml}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SectionCard>

      <SectionCard title="Checklist TISS" description="Validações antes do envio à operadora." icon={ListChecks}>
        <div className="space-y-3">
          {workflow.map((step, index) => (
            <div key={step} className="flex items-start gap-3 rounded-xl border border-gray-100 p-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-100 text-sm font-bold text-sky-700">{index + 1}</span>
              <p className="text-sm font-medium text-gray-700">{step}</p>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  )
}

function AtendimentoModule() {
  return (
    <SectionCard
      title="Fila de atendimento e autorização"
      description="Registre a jornada assistencial com dados necessários para cobrança TISS."
      icon={HeartPulse}
      action={<button className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"><CalendarDays className="h-4 w-4" /> Agenda do dia</button>}
    >
      <div className="grid gap-4 lg:grid-cols-3">
        {appointments.map((item) => (
          <div key={`${item.horario}-${item.paciente}`} className="rounded-2xl border border-gray-100 p-4">
            <div className="flex items-center justify-between">
              <span className="text-lg font-bold text-gray-900">{item.horario}</span>
              <StatusBadge variant={item.autorizacao === 'Autorizada' || item.autorizacao === 'Pré-autorizada' ? 'green' : 'amber'}>{item.autorizacao}</StatusBadge>
            </div>
            <h3 className="mt-4 font-bold text-gray-900">{item.paciente}</h3>
            <p className="mt-1 text-sm text-gray-500">Guia: {item.guia}</p>
            <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-sky-700">
              <Activity className="h-4 w-4" /> {item.etapa}
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  )
}

function PacientesModule() {
  return (
    <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
      <SectionCard title="Novo paciente" description="Campos-base para identificação do beneficiário na guia TISS." icon={UserRound}>
        <div className="grid gap-4">
          {['Nome completo', 'CPF', 'Número da carteirinha', 'Validade da carteira', 'Plano/produto', 'Data de nascimento'].map((field) => (
            <label key={field} className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-gray-500">{field}</span>
              <input className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100" placeholder={field} />
            </label>
          ))}
        </div>
      </SectionCard>
      <SectionCard title="Beneficiários recentes" description="Base de pacientes com elegibilidade operacional." icon={Users}>
        <div className="space-y-3">
          {patients.map((patient) => (
            <div key={patient.carteira} className="flex flex-col gap-3 rounded-2xl border border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-bold text-gray-900">{patient.nome}</h3>
                <p className="text-sm text-gray-500">Carteira {patient.carteira} • {patient.plano} • Nasc. {patient.nascimento}</p>
              </div>
              <StatusBadge variant={patient.status === 'Elegível' ? 'green' : 'amber'}>{patient.status}</StatusBadge>
            </div>
          ))}
        </div>
      </SectionCard>
    </div>
  )
}

function ProcedimentosModule() {
  return (
    <SectionCard
      title="Cadastro de procedimentos e pacotes"
      description="Catálogo para itens de guia, composição de pacote e regras de auditoria."
      icon={PackagePlus}
      action={<button className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-amber-600"><Plus className="h-4 w-4" /> Procedimento</button>}
    >
      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <input className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100" placeholder="Buscar por código TUSS, descrição ou pacote" />
        </div>
        <button className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"><Filter className="h-4 w-4" /> Filtrar</button>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {procedures.map((procedure) => (
          <div key={procedure.codigo} className="rounded-2xl border border-gray-100 p-4">
            <div className="flex items-center justify-between">
              <span className="rounded-lg bg-gray-100 px-2 py-1 font-mono text-xs font-bold text-gray-700">{procedure.codigo}</span>
              <StatusBadge variant="gray">{procedure.tabela}</StatusBadge>
            </div>
            <h3 className="mt-4 min-h-12 font-bold text-gray-900">{procedure.descricao}</h3>
            <div className="mt-4 flex items-center justify-between text-sm">
              <span className="text-gray-500">Porte {procedure.porte}</span>
              <span className="font-bold text-gray-900">{currency.format(procedure.valor)}</span>
            </div>
          </div>
        ))}
      </div>
    </SectionCard>
  )
}

function TabelasModule() {
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
      <SectionCard title="Tabelas e domínios ANS" description="Referenciais operacionais para parametrização do padrão TISS." icon={Database}>
        <div className="space-y-3">
          {ansTables.map((table) => (
            <div key={table.codigo} className="rounded-2xl border border-gray-100 p-4">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Tabela {table.codigo}</p>
                  <h3 className="font-bold text-gray-900">{table.nome}</h3>
                  <p className="mt-1 text-sm text-gray-500">Uso: {table.uso}</p>
                </div>
                <StatusBadge variant="blue">Rev. {table.revisao}</StatusBadge>
              </div>
            </div>
          ))}
        </div>
      </SectionCard>
      <SectionCard title="Governança regulatória" description="Configurações para manter rastreabilidade de versões." icon={ShieldCheck}>
        <div className="space-y-4 text-sm text-gray-600">
          <div className="rounded-xl bg-sky-50 p-4 text-sky-800">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0" />
              <p>Referência operacional configurada para Padrão TISS Março/2026, com controle de competência e versionamento por convênio.</p>
            </div>
          </div>
          <div className="grid gap-3">
            {['Versionar tabelas por competência', 'Bloquear envio com tabela vencida', 'Auditar alteração de regra comercial', 'Exportar evidência de parametrização'].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-xl border border-gray-100 p-3">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span className="font-medium text-gray-700">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>
    </div>
  )
}

function ModuleContent({ activeModule }) {
  if (activeModule === 'atendimento') return <AtendimentoModule />
  if (activeModule === 'pacientes') return <PacientesModule />
  if (activeModule === 'procedimentos') return <ProcedimentosModule />
  if (activeModule === 'tabelas') return <TabelasModule />
  return <FaturamentoModule />
}

export default function FaturamentoTiss() {
  const { modulo } = useParams()
  const activeModule = moduleRoutes.some((item) => item.id === modulo) ? modulo : 'faturamento'
  const activeInfo = moduleRoutes.find((item) => item.id === activeModule)
  const ActiveIcon = activeInfo.icon

  const totals = useMemo(() => {
    const totalFaturado = batches.reduce((sum, batch) => sum + batch.valor, 0)
    const totalGuias = batches.reduce((sum, batch) => sum + batch.guias, 0)
    return { totalFaturado, totalGuias }
  }, [])

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-sky-50/40 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-sky-700 via-indigo-700 to-violet-700 shadow-xl">
          <div className="grid gap-6 p-6 text-white lg:grid-cols-[1fr_0.65fr] lg:p-8">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide backdrop-blur">
                <BadgeCheck className="h-4 w-4" /> Padrão TISS ANS
              </div>
              <div className="mt-5 flex items-start gap-4">
                <div className={`rounded-2xl bg-gradient-to-br ${activeInfo.color} p-4 shadow-lg ring-1 ring-white/20`}>
                  <ActiveIcon className="h-7 w-7 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{activeInfo.title}</h1>
                  <p className="mt-2 max-w-3xl text-sm leading-6 text-sky-100 md:text-base">Módulos integrados para cadastro, atendimento, procedimentos, tabelas ANS, geração de lote e acompanhamento financeiro conforme o fluxo TISS.</p>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <button className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-sky-700 shadow-sm hover:bg-sky-50"><Send className="h-4 w-4" /> Gerar XML TISS</button>
                <button className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/20 hover:bg-white/15"><Download className="h-4 w-4" /> Exportar lote</button>
                <button className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/20 hover:bg-white/15"><RefreshCw className="h-4 w-4" /> Sincronizar tabelas</button>
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/20 backdrop-blur">
              <h2 className="flex items-center gap-2 font-bold"><Layers className="h-5 w-5" /> Esteira operacional</h2>
              <div className="mt-4 space-y-3">
                {['Cadastro', 'Autorização', 'Execução', 'Faturamento', 'Retorno/Glosa'].map((item, index) => (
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

        <ModuleNavigation activeModule={activeModule} />

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard title="Faturado em lotes" value={currency.format(totals.totalFaturado)} detail="3 lotes em produção" icon={CreditCard} tone="from-sky-500 to-indigo-500" />
          <StatCard title="Guias no ciclo" value={totals.totalGuias} detail="Consulta, SP/SADT e internação" icon={FileText} tone="from-emerald-500 to-teal-500" />
          <StatCard title="Pendências TISS" value="7" detail="Campos obrigatórios e senhas" icon={AlertTriangle} tone="from-amber-500 to-orange-500" />
          <StatCard title="Compliance" value="Mar/2026" detail="Competência de tabelas ANS" icon={Lock} tone="from-violet-500 to-purple-500" />
        </div>

        <ModuleContent activeModule={activeModule} />

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <BookOpen className="h-6 w-6 text-sky-600" />
            <h3 className="mt-3 font-bold text-gray-900">Documentação operacional</h3>
            <p className="mt-2 text-sm text-gray-500">Padronize campos obrigatórios por guia, versão de layout, retorno e demonstrativos.</p>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <FileCode2 className="h-6 w-6 text-indigo-600" />
            <h3 className="mt-3 font-bold text-gray-900">Motor XML</h3>
            <p className="mt-2 text-sm text-gray-500">Prepare estrutura para validar XSD, gerar mensagens e armazenar protocolos.</p>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <Building2 className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 font-bold text-gray-900">Regras por convênio</h3>
            <p className="mt-2 text-sm text-gray-500">Configure tabela, contrato, pacotes, prestador executante e codificação exigida.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
