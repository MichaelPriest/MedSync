import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle, ArrowRight, BellRing, CalendarDays, CheckCircle2,
  CircleDollarSign, FileWarning, Layers3, ShieldCheck, Stethoscope,
  UsersRound, Activity, Sparkles
} from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'
import {
  ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPanel, ClinicStatusBadge
} from '../../../components/clinica/ClinicUI'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import {
  listarAgendaClinica,
  listarLotesClinica,
  obterResumoClinica,
} from '../../../services/clinicaTissRuntimeService'

const money = (value) => new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
}).format(Number(value || 0))

const tooltipStyle = {
  borderRadius: 14,
  border: '1px solid #e2e8f0',
  boxShadow: '0 12px 30px rgba(15,23,42,.08)',
  fontSize: 12,
}

const statusTone = {
  confirmado: 'emerald',
  realizado: 'emerald',
  agendado: 'sky',
  aguardando: 'amber',
  em_atendimento: 'sky',
  cancelado: 'rose',
  rascunho: 'slate',
  pronto_envio: 'emerald',
  enviado: 'sky',
  protocolado: 'violet',
}

export default function DashboardClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [resumo, setResumo] = useState(null)
  const [agenda, setAgenda] = useState([])
  const [lotes, setLotes] = useState([])
  const [loading, setLoading] = useState(true)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      const [summary, agendaRows, lotRows] = await Promise.all([
        obterResumoClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarAgendaClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
        listarLotesClinica({ tenantId: tenantAtual.id, unidadeId: unidadeAtual?.id || null }),
      ])
      setResumo(summary)
      setAgenda(agendaRows)
      setLotes(lotRows)
    } catch (error) {
      notify.error(error.message || 'Não foi possível carregar o painel da clínica.')
      setResumo((current) => current || {
        pacientes: 0, agendaHoje: 0, atendimentosAbertos: 0, guiasPendentes: 0,
        guiasProntas: 0, lotesAbertos: 0, valorProntoFaturar: 0,
      })
      setAgenda([])
      setLotes([])
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const cards = [
    { label: 'Pacientes ativos', value: resumo?.pacientes || 0, icon: UsersRound, hint: 'cadastro clínico ativo', to: '/clinica/pacientes', tone: 'sky' },
    { label: 'Agenda de hoje', value: resumo?.agendaHoje || 0, icon: CalendarDays, hint: 'consultas e procedimentos', to: '/clinica/agenda', tone: 'violet' },
    { label: 'Atendimentos em aberto', value: resumo?.atendimentosAbertos || 0, icon: Stethoscope, hint: 'em fluxo assistencial', to: '/clinica/atendimentos', tone: 'emerald' },
    { label: 'Guias pendentes', value: resumo?.guiasPendentes || 0, icon: FileWarning, hint: 'necessitam revisão', to: '/clinica/faturamento-tiss', tone: 'amber' },
    { label: 'Lotes ativos', value: resumo?.lotesAbertos || 0, icon: Layers3, hint: 'em preparação ou envio', to: '/clinica/lotes-tiss', tone: 'violet' },
    { label: 'Pronto para faturar', value: money(resumo?.valorProntoFaturar), icon: CircleDollarSign, hint: 'guias liberadas', to: '/clinica/faturamento-tiss', tone: 'emerald' },
  ]

  const chartData = useMemo(() => [
    { etapa: 'Agenda', total: Number(resumo?.agendaHoje || 0) },
    { etapa: 'Atendimentos', total: Number(resumo?.atendimentosAbertos || 0) },
    { etapa: 'Pendentes', total: Number(resumo?.guiasPendentes || 0) },
    { etapa: 'Prontas', total: Number(resumo?.guiasProntas || 0) },
    { etapa: 'Lotes', total: Number(resumo?.lotesAbertos || 0) },
  ], [resumo])

  const agendaHoje = useMemo(() => {
    const now = new Date()
    return agenda.filter((item) => {
      const d = new Date(item.inicio)
      return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
    }).slice(0, 6)
  }, [agenda])

  const pendencias = [
    { label: 'Guias pendentes de revisão', value: resumo?.guiasPendentes || 0, icon: FileWarning, tone: 'rose', to: '/clinica/faturamento-tiss' },
    { label: 'Atendimentos em aberto', value: resumo?.atendimentosAbertos || 0, icon: Stethoscope, tone: 'amber', to: '/clinica/atendimentos' },
    { label: 'Lotes em fluxo', value: resumo?.lotesAbertos || 0, icon: Layers3, tone: 'sky', to: '/clinica/lotes-tiss' },
  ]

  return (
    <ClinicPage>
      <section className="relative overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-sm">
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-sky-200/45 blur-3xl" />
        <div className="pointer-events-none absolute right-48 top-10 h-40 w-40 rounded-full bg-indigo-200/40 blur-3xl" />
        <div className="relative grid gap-6 bg-gradient-to-r from-white via-sky-50/70 to-indigo-50/70 p-6 lg:grid-cols-[1.35fr_0.65fr] lg:p-8">
          <div className="flex flex-col justify-center">
            <div className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-bold uppercase tracking-[0.12em] text-sky-700 ring-1 ring-sky-100">
              <Sparkles className="h-3.5 w-3.5" />MedSync Clínica
            </div>
            <h1 className="max-w-4xl text-3xl font-bold tracking-tight text-slate-950 md:text-4xl">Visão geral da Clínica</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 md:text-base">
              Acompanhe pacientes, agenda, atendimentos e toda a operação integrada com TISS.
              Da autorização à conciliação, em um só lugar.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/clinica/atendimentos" className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-sky-200 transition hover:-translate-y-0.5">
                <Stethoscope className="h-4 w-4" />Novo atendimento
              </Link>
              <Link to="/clinica/faturamento-tiss" className="inline-flex items-center gap-2 rounded-xl border border-sky-200 bg-white px-4 py-2.5 text-sm font-semibold text-sky-700 shadow-sm transition hover:-translate-y-0.5 hover:bg-sky-50">
                Nova guia <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 self-center">
            <div className="rounded-3xl border border-white/80 bg-white/80 p-4 shadow-sm backdrop-blur">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Guias prontas</p>
              <p className="mt-2 text-3xl font-bold text-slate-950">{resumo?.guiasProntas || 0}</p>
              <p className="mt-1 text-xs text-emerald-600">aptas para lote</p>
            </div>
            <div className="rounded-3xl border border-white/80 bg-white/80 p-4 shadow-sm backdrop-blur">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Integração TISS</p>
              <div className="mt-2 flex items-center gap-2 text-emerald-700"><CheckCircle2 className="h-6 w-6" /><span className="text-lg font-bold">Online</span></div>
              <p className="mt-1 text-xs text-slate-500">configuração por operadora</p>
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <ClinicPanel><ClinicLoading label="Carregando indicadores clínicos..." /></ClinicPanel>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
            {cards.map((card) => <ClinicMetricCard key={card.label} {...card} />)}
          </section>

          <section className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr_0.75fr]">
            <ClinicPanel title="Fluxo operacional clínico" description="Volume atual das principais etapas da operação." icon={Activity}>
              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="etapa" tick={{ fontSize: 10, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 10, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#f8fafc' }} />
                    <Bar dataKey="total" fill="#2563eb" radius={[8, 8, 0, 0]} maxBarSize={52} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ClinicPanel>

            <ClinicPanel
              title="Agenda de hoje"
              description="Próximos compromissos da unidade."
              icon={CalendarDays}
              action={<Link to="/clinica/agenda" className="text-xs font-semibold text-sky-700 hover:text-sky-900">Ver todos →</Link>}
            >
              {agendaHoje.length ? (
                <div className="space-y-2">
                  {agendaHoje.map((item) => (
                    <Link key={item.id} to="/clinica/agenda" className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 transition hover:border-sky-200 hover:bg-white hover:shadow-sm">
                      <div className="w-12 shrink-0 text-center text-xs font-bold text-slate-500">
                        {new Date(item.inicio).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">{item.clinica_pacientes?.nome || 'Paciente'}</p>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{item.tipo || 'Atendimento'} · {item.clinica_profissionais?.nome || 'Profissional não definido'}</p>
                      </div>
                      <ClinicStatusBadge tone={statusTone[item.status] || 'slate'}>{item.status || 'agendado'}</ClinicStatusBadge>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="flex min-h-[250px] flex-col items-center justify-center text-center">
                  <CalendarDays className="h-8 w-8 text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-700">Sem compromissos para hoje</p>
                  <Link to="/clinica/agenda" className="mt-2 text-xs font-semibold text-sky-700">Abrir agenda</Link>
                </div>
              )}
            </ClinicPanel>

            <ClinicPanel
              title="Pendências operacionais"
              description="Itens que merecem atenção."
              icon={AlertTriangle}
            >
              <div className="space-y-2">
                {pendencias.map(({ label, value, icon: Icon, tone, to }) => (
                  <Link key={label} to={to} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-white p-3 transition hover:border-sky-200 hover:shadow-sm">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${tone === 'rose' ? 'bg-rose-50 text-rose-600' : tone === 'amber' ? 'bg-amber-50 text-amber-600' : 'bg-sky-50 text-sky-600'}`}>
                      <Icon className="h-4 w-4" />
                    </div>
                    <p className="min-w-0 flex-1 text-sm font-semibold text-slate-800">{label}</p>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">{value}</span>
                  </Link>
                ))}
              </div>
            </ClinicPanel>
          </section>

          <section className="grid gap-5 xl:grid-cols-[0.9fr_1fr_1fr]">
            <ClinicPanel title="Status da integração TISS" description="Fluxo técnico entre Clínica e operadoras." icon={ShieldCheck}>
              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  ['Elegibilidade', 'Consulta online', 'emerald'],
                  ['Autorizações', 'Retorno TISS', 'emerald'],
                  ['Lotes TISS', resumo?.lotesAbertos ? 'Em processamento' : 'Sem fila', resumo?.lotesAbertos ? 'sky' : 'slate'],
                  ['Conciliação', 'Bridge preparado', 'violet'],
                ].map(([name, status, tone]) => (
                  <div key={name} className="rounded-2xl border border-slate-100 bg-slate-50/60 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">{name}</p>
                      <ClinicStatusBadge tone={tone}>{status}</ClinicStatusBadge>
                    </div>
                  </div>
                ))}
              </div>
            </ClinicPanel>

            <ClinicPanel title="Alertas e comunicados" description="Eventos importantes do fluxo clínico." icon={BellRing}>
              <div className="space-y-2">
                {resumo?.guiasPendentes > 0 ? (
                  <Link to="/clinica/faturamento-tiss" className="flex items-center gap-3 rounded-2xl bg-rose-50 p-3 text-rose-800 ring-1 ring-rose-100">
                    <AlertTriangle className="h-5 w-5 shrink-0" />
                    <div><p className="text-sm font-semibold">Há guias com pendências</p><p className="text-xs text-rose-600">{resumo.guiasPendentes} guia(s) precisam de revisão.</p></div>
                  </Link>
                ) : (
                  <div className="flex items-center gap-3 rounded-2xl bg-emerald-50 p-3 text-emerald-800 ring-1 ring-emerald-100">
                    <CheckCircle2 className="h-5 w-5 shrink-0" />
                    <div><p className="text-sm font-semibold">Nenhuma pendência crítica</p><p className="text-xs text-emerald-600">O fluxo atual está sem alertas de guia.</p></div>
                  </div>
                )}
              </div>
            </ClinicPanel>

            <ClinicPanel
              title="Últimos lotes TISS"
              description="Acompanhamento dos lotes clínicos."
              icon={Layers3}
              action={<Link to="/clinica/lotes-tiss" className="text-xs font-semibold text-sky-700 hover:text-sky-900">Ver todos →</Link>}
            >
              {lotes.length ? (
                <div className="space-y-2">
                  {lotes.slice(0, 5).map((lote) => (
                    <div key={lote.id} className="flex items-center gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-3">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-slate-900">Lote {lote.numero_lote}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{lote.quantidade_guias || lote.clinica_lote_guias?.length || 0} guia(s) · {money(lote.valor_total)}</p>
                      </div>
                      <ClinicStatusBadge tone={statusTone[lote.status] || 'slate'}>{lote.status}</ClinicStatusBadge>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex min-h-36 flex-col items-center justify-center text-center">
                  <Layers3 className="h-7 w-7 text-slate-300" />
                  <p className="mt-2 text-sm text-slate-500">Nenhum lote clínico disponível.</p>
                </div>
              )}
            </ClinicPanel>
          </section>
        </>
      )}
    </ClinicPage>
  )
}
