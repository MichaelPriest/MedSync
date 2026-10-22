import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BarChart3, Building2, CalendarDays, CheckCircle2, CircleDollarSign,
  FileText, Plus, Stethoscope, UsersRound, Zap, UserRound, Search, Tablet,
  ListTodo, Monitor, Radio, UserCog, BookOpen, ShieldCheck, Layers3,
  FileWarning, WalletCards, Boxes, Package, DoorOpen, FileSpreadsheet, Settings
} from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'
import {
  ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPanel, ClinicStatusBadge
} from '../../../components/clinica/ClinicUI'
import { useAuth } from '../../../contexts/AuthContext'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import {
  listarAgendaClinica,
  listarGuiasClinica,
  obterResumoClinica,
} from '../../../services/clinicaTissRuntimeService'

const money = (value) => new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
}).format(Number(value || 0))

const statusTone = {
  confirmado: 'emerald',
  realizado: 'emerald',
  agendado: 'sky',
  aguardando: 'amber',
  em_atendimento: 'sky',
  cancelado: 'rose',
  rascunho: 'slate',
  pendencia: 'amber',
  pronta_envio: 'emerald',
  autorizada: 'emerald',
}

const moduleGroups = [
  {
    title: 'Início e recepção',
    description: 'Organize a chegada, a agenda e a chamada dos pacientes.',
    items: [
      { to: '/clinica/recepcao-tablet', label: 'Recepção', description: 'Check-in e recepção em tablet', icon: Tablet },
      { to: '/clinica/agenda', label: 'Agenda', description: 'Consultas, procedimentos e encaixes', icon: CalendarDays },
      { to: '/clinica/fila-chamadas', label: 'Fila de chamadas', description: 'Gerenciar a fila de pacientes', icon: ListTodo },
      { to: '/clinica/painel-chamadas', label: 'Painel de chamadas / TV', description: 'Exibir chamadas para pacientes', icon: Monitor },
      { to: '/clinica/transmissao', label: 'Transmissão do painel', description: 'Configurar a transmissão do painel', icon: Radio },
    ],
  },
  {
    title: 'Assistência ao paciente',
    description: 'Acompanhe cadastros, profissionais e cuidado assistencial.',
    items: [
      { to: '/clinica/pacientes', label: 'Pacientes', description: 'Cadastro e dados assistenciais', icon: UsersRound },
      { to: '/clinica/profissionais', label: 'Profissionais', description: 'Equipe, conselhos e especialidades', icon: UserCog },
      { to: '/clinica/atendimentos', label: 'Atendimentos', description: 'Fluxo de atendimento clínico', icon: Stethoscope },
      { to: '/clinica/prontuario', label: 'Prontuário', description: 'Evoluções e registros clínicos', icon: BookOpen },
    ],
  },
  {
    title: 'Convênios e TISS',
    description: 'Gerencie autorizações, faturamento e retorno de glosas.',
    items: [
      { to: '/clinica/autorizacoes', label: 'Autorizações', description: 'Autorizações junto às operadoras', icon: ShieldCheck },
      { to: '/clinica/faturamento-tiss', label: 'Faturamento TISS', description: 'Guias e fila de faturamento', icon: FileText },
      { to: '/clinica/lotes-tiss', label: 'Lotes TISS', description: 'Composição e acompanhamento de lotes', icon: Layers3 },
      { to: '/clinica/glosas-recursos', label: 'Glosas e recursos', description: 'Analisar glosas e acompanhar recursos', icon: FileWarning },
    ],
  },
  {
    title: 'Financeiro e suprimentos',
    description: 'Controle financeiro, compras e catálogo de itens da clínica.',
    items: [
      { to: '/clinica/financeiro', label: 'Financeiro da clínica', description: 'Receitas, despesas e fluxo financeiro', icon: WalletCards },
      { to: '/clinica/compras-estoque', label: 'Compras e estoque', description: 'Fornecedores, estoque e transferências', icon: Boxes },
      { to: '/clinica/catalogo-itens', label: 'Cadastro de itens', description: 'Materiais, medicamentos, taxas e procedimentos', icon: Package },
    ],
  },
  {
    title: 'Cadastros e administração',
    description: 'Mantenha a estrutura e os parâmetros da operação atualizados.',
    items: [
      { to: '/clinica/estrutura-fisica', label: 'Estrutura física', description: 'Prédios, andares, setores e salas', icon: DoorOpen },
      { to: '/clinica/unidades', label: 'Unidades', description: 'Cadastro e gestão de unidades', icon: Building2 },
      { to: '/clinica/convenios', label: 'Convênios', description: 'Operadoras e vínculos de atendimento', icon: ShieldCheck },
      { to: '/clinica/tabelas', label: 'Tabelas TISS', description: 'Tabelas e códigos utilizados no faturamento', icon: FileSpreadsheet },
      { to: '/clinica/contratos', label: 'Contratos e tabelas', description: 'Regras contratuais e tabelas negociadas', icon: FileText },
      { to: '/clinica/configuracoes', label: 'Configurações da clínica', description: 'Parâmetros e preferências do módulo', icon: Settings },
    ],
  },
  {
    title: 'Relatórios e acompanhamento',
    description: 'Consulte indicadores operacionais e relatórios da clínica.',
    items: [
      { to: '/clinica/relatorios', label: 'Relatórios da clínica', description: 'Agenda, atendimentos, lotes e indicadores', icon: BarChart3 },
    ],
  },
]

const dayKey = (value) => {
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ''
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function DashboardClinica() {
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual } = useTenant()
  const [resumo, setResumo] = useState(null)
  const [agenda, setAgenda] = useState([])
  const [guias, setGuias] = useState([])
  const [loading, setLoading] = useState(true)
  const [moduleSearch, setModuleSearch] = useState('')

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [summary, agendaRows, guiaRows] = await Promise.all([
        obterResumoClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarAgendaClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarGuiasClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setResumo(summary)
      setAgenda(agendaRows)
      setGuias(guiaRows)
    } catch (error) {
      notify.error(error.message || 'Não foi possível carregar o painel da clínica.')
      setResumo({
        pacientes: 0, agendaHoje: 0, atendimentosAbertos: 0,
        guiasPendentes: 0, guiasProntas: 0, valorProntoFaturar: 0,
      })
      setAgenda([])
      setGuias([])
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const cards = [
    { label: 'Pacientes ativos', value: resumo?.pacientes || 0, icon: UsersRound, hint: 'cadastros assistenciais ativos', to: '/clinica/pacientes', tone: 'sky' },
    { label: 'Agenda de hoje', value: resumo?.agendaHoje || 0, icon: CalendarDays, hint: 'consultas e procedimentos', to: '/clinica/agenda', tone: 'sky' },
    { label: 'Guias prontas', value: resumo?.guiasProntas || 0, icon: FileText, hint: 'liberadas para composição de lote', to: '/clinica/faturamento-tiss', tone: 'emerald' },
    { label: 'Atendimentos em andamento', value: resumo?.atendimentosAbertos || 0, icon: Stethoscope, hint: resumo?.guiasPendentes ? `${resumo.guiasPendentes} aguardando revisão` : 'fluxo assistencial atual', to: '/clinica/atendimentos', tone: 'violet' },
    { label: 'Valor pronto para faturar', value: money(resumo?.valorProntoFaturar), icon: CircleDollarSign, hint: 'guias liberadas no período', to: '/clinica/faturamento-tiss', tone: 'emerald' },
  ]

  const agendaHoje = useMemo(() => {
    const key = dayKey(new Date())
    return agenda.filter((item) => dayKey(item.inicio) === key).slice(0, 5)
  }, [agenda])

  const guiasAbertas = useMemo(
    () => guias.filter((g) => g.status !== 'cancelada').slice(0, 5),
    [guias]
  )

  const chartData = useMemo(() => {
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date()
      date.setHours(0, 0, 0, 0)
      date.setDate(date.getDate() - (6 - index))
      const key = dayKey(date)
      const agendaDia = agenda.filter((row) => dayKey(row.inicio) === key).length
      const guiasDia = guias.filter((row) => dayKey(row.created_at) === key)
      const valor = guiasDia.reduce((sum, row) => sum + Number(row.valor_total || 0), 0) / 1000
      return {
        dia: date.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', ''),
        atendimentos: agendaDia,
        guias: guiasDia.length,
        valor: Number(valor.toFixed(1)),
      }
    })
  }, [agenda, guias])

  const firstName = String(profile?.nome_completo || profile?.nome || 'Profissional').split(' ')[0]

  const quickLinks = [
    { to: '/clinica/agenda', label: 'Novo agendamento', description: 'Agendar consulta ou procedimento', icon: CalendarDays, tone: 'blue' },
    { to: '/clinica/pacientes', label: 'Novo paciente', description: 'Cadastrar paciente', icon: UserRound, tone: 'blue' },
    { to: '/clinica/faturamento-tiss', label: 'Emitir guia TISS', description: 'Gerar guia de consulta ou procedimento', icon: FileText, tone: 'amber' },
    { to: '/clinica/atendimentos', label: 'Registrar atendimento', description: 'Abrir prontuário', icon: Stethoscope, tone: 'emerald' },
    { to: '/clinica/relatorios', label: 'Ver relatórios', description: 'Agenda, lotes, glosas e indicadores', icon: BarChart3, tone: 'violet' },
  ]

  return (
    <ClinicPage>
      <section className="relative overflow-hidden rounded-3xl border border-blue-200/70 bg-gradient-to-br from-[#0b56e8] via-[#356df3] to-indigo-600 p-5 text-white shadow-[0_18px_50px_rgba(37,99,235,0.20)] sm:p-6 lg:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 h-64 w-64 rounded-full bg-cyan-300/15 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.85fr)] lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white/15 px-3 py-1 text-[10px] font-extrabold uppercase tracking-[0.12em] ring-1 ring-white/20">MedSync Clínica</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-3 py-1 text-[10px] font-bold text-emerald-50 ring-1 ring-emerald-200/25">
                <Building2 className="h-3 w-3" />{unidadeAtual?.nome || 'Todas as unidades'}
              </span>
            </div>
            <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.08em] text-blue-100">Bem-vindo, {firstName}</p>
            <h1 className="mt-1 max-w-2xl text-[31px] font-extrabold tracking-[-0.04em] text-white sm:text-[38px]">Seu dia clínico em um só lugar</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-blue-50/90">Agenda, atendimento, prontuário e TISS conectados para reduzir cliques e manter a equipe focada no cuidado.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/clinica/agenda" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#0757f2] shadow-lg shadow-blue-950/10 transition hover:-translate-y-0.5 hover:bg-blue-50">
                <Plus className="h-4 w-4" />Novo agendamento
              </Link>
              <Link to="/clinica/atendimentos" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-bold text-white backdrop-blur transition hover:bg-white/15">
                Abrir atendimentos <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
            {[
              { label: 'Agenda hoje', value: loading ? '—' : (resumo?.agendaHoje || 0), icon: CalendarDays },
              { label: 'Em atendimento', value: loading ? '—' : (resumo?.atendimentosAbertos || 0), icon: Stethoscope },
              { label: 'Guias prontas', value: loading ? '—' : (resumo?.guiasProntas || 0), icon: CheckCircle2 },
            ].map(({ label, value, icon: Icon }) => (
              <div key={label} className="rounded-2xl border border-white/20 bg-white/12 p-4 backdrop-blur-md">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15"><Icon className="h-4 w-4" /></span>
                  <strong className="text-2xl font-extrabold tracking-[-0.03em]">{value}</strong>
                </div>
                <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.08em] text-blue-100">{label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {loading ? (
        <ClinicPanel><ClinicLoading label="Carregando indicadores clínicos..." /></ClinicPanel>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {cards.map((card) => <ClinicMetricCard key={card.label} {...card} />)}
          </section>

          <section className="space-y-4">
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.12em] text-blue-600">Navegação completa</p>
                <h2 className="mt-1 text-lg font-extrabold tracking-tight text-slate-900">Todos os módulos da Clínica</h2>
                <p className="mt-1 text-sm text-slate-500">Acesse as páginas do produto por fluxo de trabalho, sem misturar os módulos da Conciliação.</p>
              </div>
              <label className="flex min-h-11 w-full items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 sm:max-w-sm">
                <Search className="h-4 w-4 shrink-0 text-slate-400" />
                <input
                  type="search"
                  value={moduleSearch}
                  onChange={(event) => setModuleSearch(event.target.value)}
                  placeholder="Buscar página ou funcionalidade..."
                  aria-label="Buscar módulos da Clínica"
                  className="min-w-0 flex-1 bg-transparent py-2 text-sm text-slate-800 outline-none placeholder:text-slate-400"
                />
                {moduleSearch && (
                  <button type="button" onClick={() => setModuleSearch('')} className="text-xs font-semibold text-blue-600">Limpar</button>
                )}
              </label>
            </div>
            <div className="space-y-5">
              {moduleGroups.map((group) => {
                const query = moduleSearch.trim().toLocaleLowerCase('pt-BR')
                const items = group.items.filter((item) =>
                  !query || [item.label, item.description, group.title].some((value) => value.toLocaleLowerCase('pt-BR').includes(query))
                )
                if (!items.length) return null
                return (
                  <div key={group.title}>
                    <div className="mb-2">
                      <h3 className="text-sm font-bold text-slate-800">{group.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-500">{group.description}</p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      {items.map(({ to, label, description, icon: Icon }) => (
                        <Link
                          key={to}
                          to={to}
                          className="group flex min-h-[100px] items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                        >
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700 transition group-hover:bg-blue-600 group-hover:text-white">
                            <Icon className="h-5 w-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm font-bold text-slate-900">{label}</span>
                            <span className="mt-1 block text-xs leading-5 text-slate-500">{description}</span>
                          </span>
                          <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
                        </Link>
                      ))}
                    </div>
                  </div>
                )
              })}
              {moduleGroups.every((group) => group.items.every((item) =>
                ![item.label, item.description, group.title].some((value) => value.toLocaleLowerCase('pt-BR').includes(moduleSearch.trim().toLocaleLowerCase('pt-BR')))
              )) && (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
                  <Search className="mx-auto h-6 w-6 text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-800">Nenhuma página encontrada</p>
                  <p className="mt-1 text-xs text-slate-500">Tente buscar por agenda, pacientes, TISS, estoque ou relatórios.</p>
                </div>
              )}
            </div>
          </section>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(330px,0.75fr)]">
            <ClinicPanel
              title="Fluxo operacional"
              description="Atendimentos, guias geradas e valor faturável dos últimos 7 dias."
              icon={BarChart3}
              action={<span className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600">Últimos 7 dias</span>}
            >
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7edf6" />
                    <XAxis dataKey="dia" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <Tooltip />
                    <Legend iconType="circle" wrapperStyle={{ fontSize: 11 }} />
                    <Bar dataKey="atendimentos" name="Atendimentos" fill="#2f80ed" radius={[4,4,0,0]} maxBarSize={18} />
                    <Bar dataKey="guias" name="Guias geradas" fill="#635bdf" radius={[4,4,0,0]} maxBarSize={18} />
                    <Bar dataKey="valor" name="Valor faturável (R$ mil)" fill="#25b57a" radius={[4,4,0,0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ClinicPanel>

            <ClinicPanel title="Atalhos rápidos" description="Acesse as principais funcionalidades." icon={Zap}>
              <div className="space-y-2">
                {quickLinks.map(({ to, label, description, icon: Icon, tone }) => (
                  <Link key={to + label} to={to} className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-3 transition hover:border-blue-200 hover:bg-blue-50/30">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone === 'amber' ? 'bg-amber-50 text-amber-600' : tone === 'emerald' ? 'bg-emerald-50 text-emerald-600' : tone === 'violet' ? 'bg-violet-50 text-violet-600' : 'bg-blue-50 text-[#0757f2]'}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900">{label}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-500">{description}</p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-slate-400" />
                  </Link>
                ))}
              </div>
            </ClinicPanel>
          </section>

          <section className="grid gap-4 xl:grid-cols-2">
            <ClinicPanel
              title="Próximos atendimentos"
              icon={Stethoscope}
              action={<Link to="/clinica/agenda" className="text-xs font-semibold text-[#0757f2]">Ver agenda completa →</Link>}
            >
              {agendaHoje.length ? (
                <div className="divide-y divide-slate-100">
                  {agendaHoje.map((item) => (
                    <Link key={item.id} to="/clinica/agenda" className="grid grid-cols-[58px_minmax(0,1fr)_auto] items-center gap-3 py-3">
                      <span className="text-sm font-bold text-slate-700">{new Date(item.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{item.clinica_pacientes?.nome || 'Paciente'}</p>
                        <p className="truncate text-[11px] text-slate-500">{item.tipo || 'Atendimento'} · {item.clinica_profissionais?.nome || 'Profissional não definido'}</p>
                      </div>
                      <ClinicStatusBadge tone={statusTone[item.status] || 'slate'}>{item.status || 'agendado'}</ClinicStatusBadge>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-sm text-slate-500">Nenhum atendimento agendado para hoje.</div>
              )}
            </ClinicPanel>

            <ClinicPanel
              title="Guias em aberto"
              icon={FileText}
              action={<Link to="/clinica/faturamento-tiss" className="text-xs font-semibold text-[#0757f2]">Ver todas →</Link>}
            >
              {guiasAbertas.length ? (
                <div className="divide-y divide-slate-100">
                  {guiasAbertas.map((guia) => (
                    <Link key={guia.id} to="/clinica/faturamento-tiss" className="flex items-center gap-3 py-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">#{guia.numero_guia_prestador || guia.id?.slice(0, 8)}</p>
                        <p className="truncate text-[11px] text-slate-500">{guia.paciente_nome || 'Paciente'} · {guia.convenio_nome || 'Operadora'}</p>
                      </div>
                      <ClinicStatusBadge tone={statusTone[guia.status] || 'amber'}>{guia.status}</ClinicStatusBadge>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="flex items-center justify-center gap-2 py-8 text-sm text-slate-500">
                  <CheckCircle2 className="h-5 w-5 text-emerald-500" />Nenhuma guia em aberto.
                </div>
              )}
            </ClinicPanel>
          </section>
        </>
      )}
    </ClinicPage>
  )
}
