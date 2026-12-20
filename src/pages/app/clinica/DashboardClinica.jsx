import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, CheckCircle2, Plus, Zap } from 'lucide-react'
import { RelatorioClinicoIcon as BarChart3, UnidadeClinicaIcon as Building2, AgendaClinicaIcon as CalendarDays, FinanceiroClinicoIcon as CircleDollarSign, AtendimentoClinicoIcon as Stethoscope, PacienteIcon as UsersRound, PacienteIcon as UserRound } from '../../../components/layout/MedSyncCoreIcons'
import { GuiaFaturamentoIcon as FileText } from '../../../components/layout/MedSyncTissIcons'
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
  listarDadosDashboardClinica,
  obterResumoClinica,
} from '../../../services/clinicaTissRuntimeService'

import { diaClinica, janelaDashboardClinica } from '../../../lib/clinica/consultasClinica.js'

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

const dayKey = diaClinica

export default function DashboardClinica() {
  const { profile } = useAuth()
  const { tenantAtual, unidadeAtual } = useTenant()
  const [resumo, setResumo] = useState(null)
  const [agenda, setAgenda] = useState([])
  const [guias, setGuias] = useState([])
  const [guiasAbertas, setGuiasAbertas] = useState([])
  const [janela, setJanela] = useState(janelaDashboardClinica)
  const requestRef = useRef(0)
  const scope = (tenantAtual?.id || '') + ':' + (unidadeAtual?.id || '')
  const [loadedScope, setLoadedScope] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    const request = ++requestRef.current
    const periodo = janelaDashboardClinica()
    const args = { tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null, janela: periodo }
    setLoading(true)
    try {
      const [summary, dados] = await Promise.all([
        obterResumoClinica(args),
        listarDadosDashboardClinica(args),
      ])
      if (request !== requestRef.current) return
      setLoadError('')
      setResumo(summary)
      setAgenda(dados.agenda)
      setGuias(dados.guias)
      setGuiasAbertas(dados.guiasAbertas)
      setJanela(periodo)
    } catch (error) {
      if (request !== requestRef.current) return
      const message = error.message || 'Não foi possível carregar o painel da clínica.'
      setLoadError(message)
      notify.error(message)
      setResumo(null)
      setAgenda([])
      setGuias([])
      setGuiasAbertas([])
    } finally {
      if (request === requestRef.current) {
        setLoadedScope(scope)
        setLoading(false)
      }
    }
  }, [tenantAtual?.id, unidadeAtual?.id, scope])

  useEffect(() => {
    void carregar()
    return () => { requestRef.current++ }
  }, [carregar])
  const carregando = loading || loadedScope !== scope

  const cards = [
    { label: 'Pacientes ativos', value: resumo?.pacientes || 0, icon: UsersRound, hint: 'cadastros assistenciais ativos', to: '/clinica/pacientes', tone: 'sky' },
    { label: 'Agenda de hoje', value: resumo?.agendaHoje || 0, icon: CalendarDays, hint: 'consultas e procedimentos', to: '/clinica/agenda', tone: 'sky' },
    { label: 'Guias prontas', value: resumo?.guiasProntas || 0, icon: FileText, hint: 'liberadas para composição de lote', to: '/clinica/faturamento-tiss', tone: 'emerald' },
    { label: 'Atendimentos em andamento', value: resumo?.atendimentosAbertos || 0, icon: Stethoscope, hint: resumo?.guiasPendentes ? `${resumo.guiasPendentes} aguardando revisão` : 'fluxo assistencial atual', to: '/clinica/atendimentos', tone: 'violet' },
    { label: 'Valor pronto para faturar', value: money(resumo?.valorProntoFaturar), icon: CircleDollarSign, hint: 'guias liberadas no período', to: '/clinica/faturamento-tiss', tone: 'emerald' },
  ]

  const agendaHoje = useMemo(() =>
    agenda.filter(item => dayKey(item.inicio) === janela.hoje && item.status !== 'cancelado'),
  [agenda, janela])

  const pontosAtencao = useMemo(() => ({
    agendaSemProfissional: agendaHoje.filter(item => !item.clinica_profissionais?.nome).length,
    guiasPendentes: resumo?.guiasPendentes || 0,
  }), [agendaHoje, resumo])

  const chartData = useMemo(() => janela.dias.map(key => {
    const date = new Date(key + 'T12:00:00Z')
    const agendaDia = agenda.filter(row => dayKey(row.inicio) === key && row.status !== 'cancelado').length
    const guiasDia = guias.filter(row => dayKey(row.created_at) === key && row.status !== 'cancelada')
    const valor = guiasDia.reduce((sum, row) => sum + Number(row.valor_total || 0), 0) / 1000
    return {
      dia: date.toLocaleDateString('pt-BR', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: '2-digit' }).replace('.', ''),
      atendimentos: agendaDia,
      guias: guiasDia.length,
      valor: Number(valor.toFixed(1)),
    }
  }), [agenda, guias, janela])

  const firstName = String(profile?.nome_completo || profile?.nome || 'Profissional').split(' ')[0]

  const quickLinks = [
    { to: '/clinica/agenda', label: 'Novo agendamento', description: 'Agendar consulta ou procedimento', icon: CalendarDays, tone: 'blue' },
    { to: '/clinica/atendimentos', label: 'Registrar atendimento', description: 'Abrir fluxo assistencial', icon: Stethoscope, tone: 'emerald' },
    { to: '/clinica/faturamento-tiss', label: 'Faturamento TISS', description: 'Revisar guias e faturamento', icon: FileText, tone: 'amber' },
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
              { label: 'Agenda hoje', value: carregando || loadError ? '—' : (resumo?.agendaHoje || 0), icon: CalendarDays },
              { label: 'Em atendimento', value: carregando || loadError ? '—' : (resumo?.atendimentosAbertos || 0), icon: Stethoscope },
              { label: 'Guias prontas', value: carregando || loadError ? '—' : (resumo?.guiasProntas || 0), icon: CheckCircle2 },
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

      {carregando ? (
        <ClinicPanel><ClinicLoading label="Carregando indicadores clínicos..." /></ClinicPanel>
      ) : loadError ? (
        <ClinicPanel title="Não foi possível carregar o painel clínico">
          <div className="space-y-3">
            <p role="alert" className="text-sm text-rose-700">{loadError}</p>
            <button type="button" onClick={() => void carregar()} className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700">Tentar novamente</button>
          </div>
        </ClinicPanel>
      ) : (
        <>
          <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {cards.map((card) => <ClinicMetricCard key={card.label} {...card} />)}
          </section>

          <section className="grid gap-4 lg:grid-cols-3">
            <ClinicPanel title="Agenda do dia" description="Volume de atendimentos agendados para hoje." icon={CalendarDays}>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-3xl font-extrabold tracking-tight text-slate-900">{agendaHoje.length}</p>
                  <p className="mt-1 text-xs text-slate-500">atendimentos agendados para hoje</p>
                </div>
                <Link to="/clinica/agenda" className="text-xs font-semibold text-[#0757f2]">Analisar agenda →</Link>
              </div>
            </ClinicPanel>
            <ClinicPanel title="Faturamento pendente" description="Guias em rascunho, com pendências ou prontas para lote." icon={FileText}>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-3xl font-extrabold tracking-tight text-slate-900">{(resumo?.guiasPendentes || 0) + (resumo?.guiasProntas || 0)}</p>
                  <p className="mt-1 text-xs text-slate-500">guias antes da formação de lote</p>
                </div>
                <Link to="/clinica/faturamento-tiss" className="text-xs font-semibold text-[#0757f2]">Acompanhar guias →</Link>
              </div>
            </ClinicPanel>
            <ClinicPanel title="Valor pronto para faturar" description="Total informado pelo resumo operacional da Clínica." icon={CircleDollarSign}>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-2xl font-extrabold tracking-tight text-slate-900">{money(resumo?.valorProntoFaturar)}</p>
                  <p className="mt-1 text-xs text-slate-500">valor disponível no resumo atual</p>
                </div>
                <Link to="/clinica/relatorios" className="text-xs font-semibold text-[#0757f2]">Ver indicadores →</Link>
              </div>
            </ClinicPanel>
          </section>

          <ClinicPanel
            title="Pontos de atenção"
            description="Pendências identificadas nos dados carregados para esta unidade."
            icon={CheckCircle2}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                  <CalendarDays className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-2xl font-extrabold text-slate-900">{pontosAtencao.agendaSemProfissional}</p>
                  <p className="text-xs leading-5 text-slate-600">Atendimentos de hoje sem profissional vinculado</p>
                  <Link to="/clinica/agenda" className="mt-1 inline-block text-xs font-semibold text-[#0757f2]">Revisar agenda →</Link>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                  <FileText className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-2xl font-extrabold text-slate-900">{pontosAtencao.guiasPendentes}</p>
                  <p className="text-xs leading-5 text-slate-600">Guias em rascunho ou com pendências</p>
                  <Link to="/clinica/faturamento-tiss" className="mt-1 inline-block text-xs font-semibold text-[#0757f2]">Revisar faturamento →</Link>
                </div>
              </div>
            </div>
          </ClinicPanel>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1.65fr)_minmax(330px,0.75fr)]">
            <ClinicPanel
              title="Fluxo operacional"
              description="Agendamentos e guias não canceladas geradas nos últimos 7 dias."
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
                    <Bar dataKey="atendimentos" name="Agendamentos" fill="#2f80ed" radius={[4,4,0,0]} maxBarSize={18} />
                    <Bar dataKey="guias" name="Guias geradas" fill="#635bdf" radius={[4,4,0,0]} maxBarSize={18} />
                    <Bar dataKey="valor" name="Valor das guias (R$ mil)" fill="#25b57a" radius={[4,4,0,0]} maxBarSize={18} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ClinicPanel>

            <ClinicPanel title="Ações prioritárias" description="Ações operacionais essenciais, sem substituir a visão de gestão." icon={Zap}>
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
                  {agendaHoje.slice(0, 5).map((item) => (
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
                  {guiasAbertas.slice(0, 5).map((guia) => (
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
