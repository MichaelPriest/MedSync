import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, CalendarDays, CircleDollarSign, ClipboardList, FileCheck2,
  FileWarning, Layers3, ShieldCheck, Stethoscope, UsersRound, Activity,
  Sparkles, TrendingUp
} from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import {
  ClinicLoading, ClinicMetricCard, ClinicPage, ClinicPanel
} from '../../../components/clinica/ClinicUI'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { obterResumoClinica } from '../../../services/clinicaTissRuntimeService'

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

export default function DashboardClinica() {
  const { tenantAtual, unidadeAtual } = useTenant()
  const [resumo, setResumo] = useState(null)
  const [loading, setLoading] = useState(true)

  const carregar = useCallback(async () => {
    if (!tenantAtual?.id) return
    setLoading(true)
    try {
      setResumo(await obterResumoClinica({
        tenantId: tenantAtual.id,
        unidadeId: unidadeAtual?.id || null,
      }))
    } catch (error) {
      notify.error(error.message || 'Não foi possível carregar o painel da clínica.')
    } finally {
      setLoading(false)
    }
  }, [tenantAtual?.id, unidadeAtual?.id])

  useEffect(() => { void carregar() }, [carregar])

  const cards = [
    { label: 'Pacientes ativos', value: resumo?.pacientes || 0, icon: UsersRound, hint: 'cadastro único do tenant', to: '/clinica/pacientes', tone: 'sky' },
    { label: 'Agenda de hoje', value: resumo?.agendaHoje || 0, icon: CalendarDays, hint: 'consultas e procedimentos', to: '/clinica/agenda', tone: 'violet' },
    { label: 'Atendimentos abertos', value: resumo?.atendimentosAbertos || 0, icon: Stethoscope, hint: 'em fluxo assistencial', to: '/clinica/atendimentos', tone: 'emerald' },
    { label: 'Guias com pendência', value: resumo?.guiasPendentes || 0, icon: FileWarning, hint: 'antes do faturamento', to: '/clinica/faturamento-tiss', tone: 'amber' },
    { label: 'Guias prontas', value: resumo?.guiasProntas || 0, icon: FileCheck2, hint: 'aptas para formar lote', to: '/clinica/faturamento-tiss', tone: 'emerald' },
    { label: 'Lotes em fluxo', value: resumo?.lotesAbertos || 0, icon: Layers3, hint: 'pré-envio e protocolo', to: '/clinica/lotes-tiss', tone: 'violet' },
  ]

  const chartData = useMemo(() => [
    { etapa: 'Agenda', total: Number(resumo?.agendaHoje || 0) },
    { etapa: 'Atend.', total: Number(resumo?.atendimentosAbertos || 0) },
    { etapa: 'Pendências', total: Number(resumo?.guiasPendentes || 0) },
    { etapa: 'Prontas', total: Number(resumo?.guiasProntas || 0) },
    { etapa: 'Lotes', total: Number(resumo?.lotesAbertos || 0) },
  ], [resumo])

  const atalhos = [
    { to: '/clinica/agenda', title: 'Novo agendamento', description: 'Consultas, terapias, exames e procedimentos.', icon: CalendarDays, tone: 'from-sky-500 to-indigo-600' },
    { to: '/clinica/atendimentos', title: 'Abrir atendimento', description: 'Paciente, profissional e guia já conectados.', icon: ClipboardList, tone: 'from-emerald-500 to-teal-600' },
    { to: '/clinica/autorizacoes', title: 'Autorizações', description: 'Situação da guia direto na operadora.', icon: ShieldCheck, tone: 'from-amber-500 to-orange-600' },
    { to: '/clinica/faturamento-tiss', title: 'Faturar TISS', description: 'Revise TUSS, CBO, valores e libere para lote.', icon: CircleDollarSign, tone: 'from-violet-500 to-indigo-600' },
  ]

  return (
    <ClinicPage>
      <ClinicaTissNav />

      <section className="relative overflow-hidden rounded-3xl border border-sky-200/70 bg-slate-950 shadow-xl shadow-sky-100/70">
        <div className="pointer-events-none absolute -right-16 -top-20 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 left-1/3 h-48 w-48 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="relative grid gap-6 bg-gradient-to-br from-sky-700/95 via-indigo-800/95 to-slate-950 p-6 text-white lg:grid-cols-[1.35fr_0.65fr] lg:p-8">
          <div className="flex flex-col justify-center">
            <div className="mb-3 inline-flex w-fit items-center gap-2 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/15 backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              Operação clínica integrada
            </div>
            <h1 className="max-w-4xl text-3xl font-bold tracking-tight md:text-4xl">
              Clínica moderna, assistencial e conectada ao faturamento TISS.
            </h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-sky-100 md:text-base">
              A mesma linguagem visual da Conciliação, com foco em agenda, atendimento, prontuário,
              autorizações, faturamento e lotes — sem misturar o dado clínico com o financeiro.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link to="/clinica/agenda" className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-sky-800 shadow-lg transition hover:-translate-y-0.5">
                Abrir agenda <ArrowRight className="h-4 w-4" />
              </Link>
              <Link to="/clinica/atendimentos" className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur transition hover:bg-white/15">
                Novo atendimento <Stethoscope className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-white/10 p-5 shadow-2xl backdrop-blur-xl">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-sky-100">Pronto para faturar</p>
                <p className="mt-2 text-3xl font-bold">{loading ? '—' : money(resumo?.valorProntoFaturar)}</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3 ring-1 ring-white/15">
                <TrendingUp className="h-6 w-6" />
              </div>
            </div>
            <div className="mt-4 h-px bg-white/10" />
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-[10px] uppercase tracking-wider text-sky-100">Guias prontas</p>
                <p className="mt-1 text-2xl font-bold">{resumo?.guiasProntas || 0}</p>
              </div>
              <div className="rounded-2xl bg-white/10 p-3">
                <p className="text-[10px] uppercase tracking-wider text-sky-100">Lotes ativos</p>
                <p className="mt-1 text-2xl font-bold">{resumo?.lotesAbertos || 0}</p>
              </div>
            </div>
            <Link to="/clinica/faturamento-tiss" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-white/90 hover:text-white">
              Ir para faturamento <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {loading ? (
        <ClinicPanel><ClinicLoading label="Carregando indicadores clínicos..." /></ClinicPanel>
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map((card) => <ClinicMetricCard key={card.label} {...card} />)}
          </section>

          <section className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
            <ClinicPanel
              title="Pulso operacional"
              description="Leitura rápida do funil clínico no período atual."
              icon={Activity}
            >
              <div className="h-[290px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis dataKey="etapa" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: '#f8fafc' }} />
                    <Bar dataKey="total" fill="#0ea5e9" radius={[8, 8, 0, 0]} maxBarSize={48} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </ClinicPanel>

            <ClinicPanel
              title="Fluxo assistencial + TISS"
              description="As quatro etapas que conectam operação clínica e financeiro."
              icon={Stethoscope}
            >
              <div className="space-y-3">
                {[
                  ['1', 'Agenda', 'Paciente e convênio entram no fluxo.', 'from-sky-500 to-indigo-600'],
                  ['2', 'Atendimento', 'Profissional, CBO e dados clínicos são registrados.', 'from-emerald-500 to-teal-600'],
                  ['3', 'Guia e lote', 'TUSS, autorização e versão TISS são validados.', 'from-violet-500 to-indigo-600'],
                  ['4', 'Conciliação', 'Após protocolo/retorno, o financeiro assume o fluxo.', 'from-amber-500 to-orange-600'],
                ].map(([n, title, text, gradient]) => (
                  <div key={n} className="group flex gap-3 rounded-2xl border border-slate-100 bg-slate-50/70 p-3 transition hover:border-sky-100 hover:bg-white hover:shadow-sm">
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${gradient} text-xs font-bold text-white shadow-sm`}>{n}</div>
                    <div>
                      <p className="font-semibold text-slate-900">{title}</p>
                      <p className="mt-0.5 text-xs leading-5 text-slate-500">{text}</p>
                    </div>
                  </div>
                ))}
              </div>
            </ClinicPanel>
          </section>

          <ClinicPanel
            title="Atalhos operacionais"
            description="Ações principais do fluxo clínico em um clique."
            icon={Sparkles}
          >
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
              {atalhos.map(({ to, title, description, icon: Icon, tone }) => (
                <Link key={to} to={to} className="group overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 transition-all hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md">
                  <div className={`mb-4 flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br ${tone} text-white shadow-sm transition group-hover:scale-105`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <p className="font-semibold text-slate-900">{title}</p>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
                  <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-sky-700 opacity-0 transition group-hover:opacity-100">
                    Abrir <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Link>
              ))}
            </div>
          </ClinicPanel>
        </>
      )}
    </ClinicPage>
  )
}
