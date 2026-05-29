import { useEffect, useMemo, useState } from 'react'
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
  Loader,
  Lock,
  PackagePlus,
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
import { useTenant } from '../../contexts/TenantContext'
import { supabase } from '../../lib/supabase/client'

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
    subtitle: 'Beneficiários extraídos das guias TISS',
    path: '/tiss/pacientes',
    icon: Users,
    color: 'from-violet-500 to-purple-500'
  },
  {
    id: 'procedimentos',
    title: 'Procedimentos',
    subtitle: 'Itens TUSS executados e cobrados',
    path: '/tiss/procedimentos',
    icon: ClipboardList,
    color: 'from-amber-500 to-orange-500'
  },
  {
    id: 'tabelas',
    title: 'Tabelas TISS/ANS',
    subtitle: 'Parametrizações reais de convênios e guias',
    path: '/tiss/tabelas',
    icon: Table2,
    color: 'from-rose-500 to-pink-500'
  }
]

const workflow = [
  'Cadastrar/importar dados de convênios, unidades e beneficiários',
  'Importar XML TISS ou registrar guias na conciliação',
  'Validar procedimentos, carteirinha, autorização e valores',
  'Enviar lote à operadora e registrar protocolo/retorno',
  'Conciliar pagamento, glosas e recursos com base nos dados importados'
]

const tableReference = [
  { codigo: '22', nome: 'Procedimentos e eventos em saúde', origem: 'procedimentos das guias' },
  { codigo: '32', nome: 'Tipo de atendimento', origem: 'campo tipo_atendimento' },
  { codigo: '52', nome: 'Tipo de consulta', origem: 'campo tipo_consulta' },
  { codigo: '57', nome: 'Regime de atendimento', origem: 'campo regime_atendimento' }
]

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

const extractProcedimentos = (guias) => {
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
      const current = grouped.get(key) || { codigo, descricao, tabela: codigoTabela, quantidade: 0, valor: 0, guias: new Set() }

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

const extractPacientes = (guias) => {
  const grouped = new Map()

  guias.forEach((guia) => {
    const carteira = getValue(guia.numero_carteira, guia.carteirinha, guia.beneficiario_numero)
    if (!carteira) return

    const current = grouped.get(carteira) || {
      carteira,
      guias: 0,
      valor: 0,
      ultimaGuia: null,
      ultimaData: null,
      autorizacoes: new Set(),
      convenios: new Set()
    }

    current.guias += 1
    current.valor += Number(getValue(guia.valor_informado_guia, guia.valor_total_guia, guia.valor_total, 0)) || 0
    current.ultimaGuia = getValue(guia.numero_guia_prestador, guia.numero_guia_operadora, guia.numero_guia, current.ultimaGuia)
    current.ultimaData = getValue(guia.data_solicitacao, guia.data_autorizacao, guia.data_inicio_fat, guia.created_at, current.ultimaData)
    if (guia.senha) current.autorizacoes.add(guia.senha)
    if (guia.convenio_id) current.convenios.add(guia.convenio_id)
    grouped.set(carteira, current)
  })

  return Array.from(grouped.values())
    .map((patient) => ({ ...patient, autorizacoes: patient.autorizacoes.size, convenios: patient.convenios.size }))
    .sort((a, b) => b.guias - a.guias)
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

function FaturamentoModule({ conciliacoes, guias }) {
  const navigate = useNavigate()

  return (
    <div className="grid gap-6 xl:grid-cols-[1.4fr_0.8fr]">
      <SectionCard
        title="Lotes e conciliações reais"
        description="Dados carregados das conciliações e guias TISS do tenant atual."
        icon={FileSpreadsheet}
        action={<button onClick={() => navigate('/conciliacao/nova')} className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-sky-700"><FilePlus2 className="h-4 w-4" /> Nova conciliação</button>}
      >
        {conciliacoes.length === 0 ? (
          <EmptyState
            title="Nenhuma conciliação real encontrada"
            description="Importe um XML TISS ou crie uma conciliação para que os lotes apareçam aqui com valores reais."
            action={<button onClick={() => navigate('/conciliacao/nova')} className="rounded-xl bg-sky-600 px-4 py-2 text-sm font-semibold text-white">Criar conciliação</button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-100 text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                  <th className="pb-3">Conciliação/Lote</th>
                  <th className="pb-3">Convênio</th>
                  <th className="pb-3">Unidade</th>
                  <th className="pb-3">Valor cobrado</th>
                  <th className="pb-3">Protocolo</th>
                  <th className="pb-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {conciliacoes.map((conciliacao) => {
                  const guiasDaConciliacao = guias.filter((guia) => guia.conciliacao_id === conciliacao.id)
                  return (
                    <tr key={conciliacao.id} className="text-gray-700">
                      <td className="py-4 font-semibold text-gray-900">
                        <button onClick={() => navigate(`/conciliacao/detalhes/${conciliacao.id}`)} className="text-left hover:text-sky-700">
                          {conciliacao.numero_lote || conciliacao.pre_nota || conciliacao.id}
                        </button>
                        <p className="text-xs font-normal text-gray-500">{guiasDaConciliacao.length} guia(s) • {formatDate(conciliacao.created_at)}</p>
                      </td>
                      <td className="py-4">{getConvenioName(conciliacao)}</td>
                      <td className="py-4">{getUnidadeName(conciliacao)}</td>
                      <td className="py-4 font-semibold">{currency.format(Number(conciliacao.valor_cobrado || 0))}</td>
                      <td className="py-4">{conciliacao.protocolo || '-'}</td>
                      <td className="py-4"><StatusBadge variant={conciliacao.status === 'conciliada' ? 'green' : conciliacao.status === 'cancelada' ? 'rose' : 'amber'}>{normalizeStatus(conciliacao.status)}</StatusBadge></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Checklist operacional" description="Etapas baseadas no fluxo real de importação, envio e conciliação." icon={ListChecks}>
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

function AtendimentoModule({ guias }) {
  const navigate = useNavigate()
  const atendimentos = guias.slice(0, 12)

  return (
    <SectionCard
      title="Atendimentos das guias TISS"
      description="Lista real extraída da tabela guias_tiss: senha, guia, carteirinha e status de conciliação."
      icon={HeartPulse}
      action={<button onClick={() => navigate('/conciliacao')} className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"><CalendarDays className="h-4 w-4" /> Ver conciliações</button>}
    >
      {atendimentos.length === 0 ? (
        <EmptyState title="Nenhuma guia TISS importada" description="Os atendimentos serão exibidos automaticamente após a importação de XML TISS em uma conciliação." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          {atendimentos.map((item) => (
            <div key={item.id} className="rounded-2xl border border-gray-100 p-4">
              <div className="flex items-center justify-between gap-3">
                <span className="font-mono text-sm font-bold text-gray-900">{getValue(item.numero_guia_prestador, item.numero_guia_operadora, item.numero_guia, 'Sem guia')}</span>
                <StatusBadge variant={item.senha ? 'green' : 'amber'}>{item.senha ? `Senha ${item.senha}` : 'Sem senha'}</StatusBadge>
              </div>
              <h3 className="mt-4 font-bold text-gray-900">Carteira {item.numero_carteira || '-'}</h3>
              <p className="mt-1 text-sm text-gray-500">Solicitação: {formatDate(getValue(item.data_solicitacao, item.data_autorizacao, item.created_at))}</p>
              <p className="mt-1 text-sm text-gray-500">Valor: {currency.format(Number(getValue(item.valor_informado_guia, item.valor_total_guia, 0)) || 0)}</p>
              <div className="mt-4 flex items-center gap-2 text-sm font-semibold text-sky-700">
                <Activity className="h-4 w-4" /> {normalizeStatus(item.status_conciliacao || item.status)}
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  )
}

function PacientesModule({ pacientes }) {
  return (
    <div className="grid gap-6 xl:grid-cols-[0.8fr_1.2fr]">
      <SectionCard title="Origem do cadastro" description="Este módulo não usa exemplos: consolida beneficiários reais encontrados nas guias TISS importadas." icon={UserRound}>
        <div className="space-y-4 text-sm text-gray-600">
          <div className="rounded-xl bg-violet-50 p-4 text-violet-800">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0" />
              <p>Como o padrão TISS recebido no sistema armazena a identificação do beneficiário pela carteirinha, os cartões abaixo são agrupados por número de carteira.</p>
            </div>
          </div>
          <div className="grid gap-3">
            {['Número da carteirinha', 'Guias vinculadas', 'Senhas/autorização', 'Valor faturado por beneficiário'].map((item) => (
              <div key={item} className="flex items-center gap-3 rounded-xl border border-gray-100 p-3">
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                <span className="font-medium text-gray-700">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </SectionCard>
      <SectionCard title="Beneficiários reais" description="Agrupamento por carteirinha a partir das guias_tiss." icon={Users}>
        {pacientes.length === 0 ? (
          <EmptyState title="Nenhum beneficiário encontrado" description="Importe guias com número de carteirinha para alimentar o cadastro de pacientes com dados reais." />
        ) : (
          <div className="space-y-3">
            {pacientes.slice(0, 20).map((patient) => (
              <div key={patient.carteira} className="flex flex-col gap-3 rounded-2xl border border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="font-bold text-gray-900">Carteira {patient.carteira}</h3>
                  <p className="text-sm text-gray-500">{patient.guias} guia(s) • {patient.autorizacoes} senha(s) • Última guia {patient.ultimaGuia || '-'}</p>
                  <p className="mt-1 text-xs text-gray-400">Último atendimento: {formatDate(patient.ultimaData)}</p>
                </div>
                <div className="text-left sm:text-right">
                  <p className="font-bold text-gray-900">{currency.format(patient.valor)}</p>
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
      description="Catálogo real consolidado a partir do JSON de procedimentos das guias TISS importadas."
      icon={PackagePlus}
      action={<button className="inline-flex items-center gap-2 rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"><Filter className="h-4 w-4" /> Dados do período</button>}
    >
      <div className="mb-4 flex flex-col gap-3 md:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-400" />
          <input className="w-full rounded-xl border border-gray-200 py-2 pl-9 pr-3 text-sm outline-none focus:border-sky-400 focus:ring-2 focus:ring-sky-100" placeholder="Busca visual sobre dados carregados" readOnly />
        </div>
      </div>
      {procedimentos.length === 0 ? (
        <EmptyState title="Nenhum procedimento real encontrado" description="Quando houver guias TISS com o campo procedimentos preenchido, os códigos TUSS e valores serão consolidados aqui." />
      ) : (
        <div className="grid gap-4 md:grid-cols-3">
          {procedimentos.slice(0, 12).map((procedure) => (
            <div key={`${procedure.codigo}-${procedure.descricao}`} className="rounded-2xl border border-gray-100 p-4">
              <div className="flex items-center justify-between">
                <span className="rounded-lg bg-gray-100 px-2 py-1 font-mono text-xs font-bold text-gray-700">{procedure.codigo}</span>
                <StatusBadge variant="gray">Tabela {procedure.tabela}</StatusBadge>
              </div>
              <h3 className="mt-4 min-h-12 font-bold text-gray-900">{procedure.descricao}</h3>
              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-gray-500">{procedure.quantidade} exec. • {procedure.guias} guia(s)</span>
                <span className="font-bold text-gray-900">{currency.format(procedure.valor)}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  )
}

function TabelasModule({ convenios, procedimentos, guias }) {
  const usedTableCodes = Array.from(new Set(procedimentos.map((item) => item.tabela).filter(Boolean)))
  const usedTypes = Array.from(new Set(guias.map((guia) => guia.tipo_atendimento).filter(Boolean)))

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_0.8fr]">
      <SectionCard title="Parametrizações reais" description="Convênios, registros ANS e códigos utilizados nas guias carregadas." icon={Database}>
        {convenios.length === 0 && usedTableCodes.length === 0 ? (
          <EmptyState title="Sem parametrizações reais para exibir" description="Cadastre convênios e importe guias TISS para visualizar registros ANS, tabelas usadas e domínios efetivamente recebidos." />
        ) : (
          <div className="space-y-3">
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
      <SectionCard title="Referência de domínios TISS" description="Domínios esperados e onde o sistema captura esses dados reais." icon={ShieldCheck}>
        <div className="space-y-4 text-sm text-gray-600">
          <div className="rounded-xl bg-sky-50 p-4 text-sky-800">
            <div className="flex items-start gap-3">
              <Info className="mt-0.5 h-5 w-5 shrink-0" />
              <p>Os domínios abaixo não são registros fictícios de produção; são referências de parametrização para validar os dados reais importados via XML TISS.</p>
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

function ModuleContent({ activeModule, data }) {
  if (activeModule === 'atendimento') return <AtendimentoModule guias={data.guias} />
  if (activeModule === 'pacientes') return <PacientesModule pacientes={data.pacientes} />
  if (activeModule === 'procedimentos') return <ProcedimentosModule procedimentos={data.procedimentos} />
  if (activeModule === 'tabelas') return <TabelasModule convenios={data.convenios} procedimentos={data.procedimentos} guias={data.guias} />
  return <FaturamentoModule conciliacoes={data.conciliacoes} guias={data.guias} />
}

export default function FaturamentoTiss() {
  const { modulo } = useParams()
  const navigate = useNavigate()
  const { tenantAtual } = useTenant()
  const activeModule = moduleRoutes.some((item) => item.id === modulo) ? modulo : 'faturamento'
  const activeInfo = moduleRoutes.find((item) => item.id === activeModule)
  const ActiveIcon = activeInfo.icon
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [data, setData] = useState({ conciliacoes: [], guias: [], glosas: [], convenios: [], pacientes: [], procedimentos: [] })

  useEffect(() => {
    if (!tenantAtual?.id) return

    let isMounted = true

    const loadData = async () => {
      setLoading(true)
      setError(null)

      try {
        const [conciliacoesResult, guiasResult, glosasResult, conveniosResult] = await Promise.all([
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
            .order('nome')
        ])

        const firstError = conciliacoesResult.error || guiasResult.error || glosasResult.error || conveniosResult.error
        if (firstError) throw firstError

        const guias = guiasResult.data || []

        if (isMounted) {
          setData({
            conciliacoes: conciliacoesResult.data || [],
            guias,
            glosas: glosasResult.data || [],
            convenios: conveniosResult.data || [],
            pacientes: extractPacientes(guias),
            procedimentos: extractProcedimentos(guias)
          })
        }
      } catch (loadError) {
        console.error('Erro ao carregar dados reais TISS:', loadError)
        if (isMounted) setError(loadError.message || 'Erro ao carregar dados reais do faturamento TISS.')
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    loadData()

    return () => {
      isMounted = false
    }
  }, [tenantAtual?.id])

  const totals = useMemo(() => {
    const totalFaturado = data.conciliacoes.reduce((sum, item) => sum + (Number(item.valor_cobrado) || 0), 0)
    const totalRecebido = data.conciliacoes.reduce((sum, item) => sum + (Number(item.valor_pago) || 0), 0)
    const totalGlosas = data.glosas.reduce((sum, item) => sum + (Number(item.valor) || Number(item.valor_glosa) || 0), 0)
    const guiasSemSenha = data.guias.filter((guia) => !guia.senha).length
    return { totalFaturado, totalRecebido, totalGlosas, guiasSemSenha, totalGuias: data.guias.length }
  }, [data])

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-sky-50/40 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="overflow-hidden rounded-3xl bg-gradient-to-r from-sky-700 via-indigo-700 to-violet-700 shadow-xl">
          <div className="grid gap-6 p-6 text-white lg:grid-cols-[1fr_0.65fr] lg:p-8">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide backdrop-blur">
                <BadgeCheck className="h-4 w-4" /> Dados reais do tenant • Padrão TISS ANS
              </div>
              <div className="mt-5 flex items-start gap-4">
                <div className={`rounded-2xl bg-gradient-to-br ${activeInfo.color} p-4 shadow-lg ring-1 ring-white/20`}>
                  <ActiveIcon className="h-7 w-7 text-white" />
                </div>
                <div>
                  <h1 className="text-3xl font-bold tracking-tight md:text-4xl">{activeInfo.title}</h1>
                  <p className="mt-2 max-w-3xl text-sm leading-6 text-sky-100 md:text-base">Módulos integrados alimentados por conciliações, guias TISS, convênios e glosas cadastrados no banco. Sem dados demonstrativos ou pacientes fictícios.</p>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-3">
                <button onClick={() => navigate('/conciliacao/nova')} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-sky-700 shadow-sm hover:bg-sky-50"><Send className="h-4 w-4" /> Importar XML TISS</button>
                <button onClick={() => navigate('/conciliacao')} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/20 hover:bg-white/15"><Download className="h-4 w-4" /> Ver conciliações</button>
                <button onClick={() => window.location.reload()} className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2 text-sm font-bold text-white ring-1 ring-white/20 hover:bg-white/15"><RefreshCw className="h-4 w-4" /> Recarregar dados</button>
              </div>
            </div>
            <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/20 backdrop-blur">
              <h2 className="flex items-center gap-2 font-bold"><Layers className="h-5 w-5" /> Esteira operacional</h2>
              <div className="mt-4 space-y-3">
                {['Cadastro real', 'XML/Guias', 'Autorização', 'Faturamento', 'Retorno/Glosa'].map((item, index) => (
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

        {error && (
          <div className="rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm text-rose-700">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
              <p>{error}</p>
            </div>
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <StatCard title="Faturado real" value={currency.format(totals.totalFaturado)} detail={`${data.conciliacoes.length} conciliação(ões)`} icon={CreditCard} tone="from-sky-500 to-indigo-500" />
          <StatCard title="Guias importadas" value={totals.totalGuias} detail="Registros em guias_tiss" icon={FileText} tone="from-emerald-500 to-teal-500" />
          <StatCard title="Glosas reais" value={currency.format(totals.totalGlosas)} detail={`${data.glosas.length} registro(s)`} icon={AlertTriangle} tone="from-amber-500 to-orange-500" />
          <StatCard title="Recebido" value={currency.format(totals.totalRecebido)} detail={`${totals.guiasSemSenha} guia(s) sem senha`} icon={Lock} tone="from-violet-500 to-purple-500" />
        </div>

        {loading ? (
          <div className="rounded-2xl border border-gray-100 bg-white p-10 text-center shadow-sm">
            <Loader className="mx-auto h-8 w-8 animate-spin text-sky-600" />
            <p className="mt-3 font-semibold text-gray-900">Carregando dados reais do faturamento TISS...</p>
            <p className="mt-1 text-sm text-gray-500">Consultando conciliações, guias, convênios e glosas do tenant atual.</p>
          </div>
        ) : (
          <ModuleContent activeModule={activeModule} data={data} />
        )}

        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <BookOpen className="h-6 w-6 text-sky-600" />
            <h3 className="mt-3 font-bold text-gray-900">Sem massa fictícia</h3>
            <p className="mt-2 text-sm text-gray-500">As listas exibem somente dados retornados do Supabase para o tenant selecionado.</p>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <FileCode2 className="h-6 w-6 text-indigo-600" />
            <h3 className="mt-3 font-bold text-gray-900">Origem XML TISS</h3>
            <p className="mt-2 text-sm text-gray-500">Procedimentos e carteirinhas são derivados dos campos importados em guias_tiss.</p>
          </div>
          <div className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm">
            <Building2 className="h-6 w-6 text-emerald-600" />
            <h3 className="mt-3 font-bold text-gray-900">Regras por convênio</h3>
            <p className="mt-2 text-sm text-gray-500">Convênios usam cadastro real com código ANS, registro ANS e status operacional.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
