import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, BarChart3, CalendarDays, CheckCircle2, CircleDollarSign,
  FileText, Plus, Stethoscope, UsersRound, Zap, UserRound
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

const HERO_IMAGE = "data:image/webp;base64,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"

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
    { to: '/relatorios', label: 'Ver relatórios', description: 'Acesso a relatórios e indicadores', icon: BarChart3, tone: 'violet' },
  ]

  return (
    <ClinicPage>
      <section className="relative min-h-[190px] overflow-hidden rounded-xl border border-blue-100 bg-[#eaf3ff] shadow-[0_4px_20px_rgba(37,99,235,0.06)]">
        <div className="absolute inset-y-0 right-0 hidden w-[54%] lg:block">
          <img src={HERO_IMAGE} alt="" className="h-full w-full object-cover object-center" />
          <div className="absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-[#eaf3ff] to-transparent" />
        </div>
        <div className="relative z-10 flex min-h-[190px] max-w-[62%] flex-col justify-center px-6 py-5 lg:px-7">
          <p className="text-[11px] font-bold uppercase tracking-[0.04em] text-[#0757f2]">Bem-vindo, {firstName}</p>
          <h1 className="mt-2 text-[30px] font-extrabold tracking-[-0.035em] text-slate-950 sm:text-[34px]">Clínica integrada e moderna</h1>
          <p className="mt-2 max-w-xl text-[14px] leading-5 text-slate-600">Mais organização, eficiência e tempo para o que realmente importa: o cuidado com seus pacientes.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/clinica/agenda" className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0757f2] px-4 text-sm font-semibold text-white shadow-sm hover:bg-[#0649cd]">
              <CalendarDays className="h-4 w-4" />Novo agendamento
            </Link>
            <Link to="/clinica/agenda" className="inline-flex h-10 items-center gap-2 rounded-lg border border-blue-200 bg-white/90 px-4 text-sm font-semibold text-[#0757f2] shadow-sm hover:bg-white">
              Ver agenda de hoje <ArrowRight className="h-4 w-4" />
            </Link>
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
