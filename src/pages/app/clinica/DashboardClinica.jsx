import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight, CalendarDays, CircleDollarSign, ClipboardList, FileCheck2,
  FileWarning, Layers3, Loader2, ShieldCheck, Stethoscope, UsersRound
} from 'lucide-react'
import ClinicaTissNav from '../../../components/clinica/ClinicaTissNav'
import { useTenant } from '../../../contexts/TenantContext'
import { notify } from '../../../lib/notify'
import { obterResumoClinica } from '../../../services/clinicaTissRuntimeService'

const money = (value) => new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
}).format(Number(value || 0))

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
    { label: 'Pacientes ativos', value: resumo?.pacientes || 0, icon: UsersRound, hint: 'cadastro único do tenant', to: '/clinica/pacientes' },
    { label: 'Agenda de hoje', value: resumo?.agendaHoje || 0, icon: CalendarDays, hint: 'consultas e procedimentos', to: '/clinica/agenda' },
    { label: 'Atendimentos abertos', value: resumo?.atendimentosAbertos || 0, icon: Stethoscope, hint: 'em fluxo assistencial', to: '/clinica/atendimentos' },
    { label: 'Guias com pendência', value: resumo?.guiasPendentes || 0, icon: FileWarning, hint: 'antes do faturamento', to: '/clinica/faturamento-tiss' },
    { label: 'Guias prontas', value: resumo?.guiasProntas || 0, icon: FileCheck2, hint: 'aptas para formar lote', to: '/clinica/faturamento-tiss' },
    { label: 'Lotes em fluxo', value: resumo?.lotesAbertos || 0, icon: Layers3, hint: 'pré-envio / protocolo', to: '/clinica/lotes-tiss' },
  ]

  const atalhos = [
    { to: '/clinica/agenda', title: 'Novo agendamento', description: 'Organize consultas, terapias, exames e procedimentos.', icon: CalendarDays },
    { to: '/clinica/atendimentos', title: 'Abrir atendimento', description: 'Inicie o atendimento já vinculado ao beneficiário e à futura guia.', icon: ClipboardList },
    { to: '/clinica/autorizacoes', title: 'Autorizações', description: 'Consulte a situação da guia diretamente na operadora.', icon: ShieldCheck },
    { to: '/clinica/faturamento-tiss', title: 'Faturar TISS', description: 'Revise TUSS, CBO, valores e libere a guia para lote.', icon: CircleDollarSign },
  ]

  return (
    <div className="min-h-full bg-slate-50 p-4 md:p-6">
      <div className="mx-auto max-w-[1500px] space-y-5">
        <ClinicaTissNav />

        <section className="overflow-hidden rounded-3xl border border-sky-100 bg-white shadow-sm">
          <div className="grid gap-6 bg-gradient-to-br from-sky-700 via-cyan-700 to-indigo-800 p-6 text-white lg:grid-cols-[1.4fr_0.6fr] lg:p-8">
            <div>
              <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold ring-1 ring-white/20">
                <Stethoscope className="h-3.5 w-3.5" /> MedSync Clínica
              </div>
              <h1 className="max-w-3xl text-2xl font-bold tracking-tight md:text-3xl">
                Do agendamento ao faturamento TISS, no mesmo fluxo.
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-sky-100 md:text-base">
                A operação assistencial usa o mesmo cadastro de unidades, convênios e integração TISS do MedSync, sem misturar o prontuário com a conciliação financeira.
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 p-5 ring-1 ring-white/15 backdrop-blur">
              <p className="text-xs font-semibold uppercase tracking-wider text-sky-100">Pronto para faturar</p>
              <p className="mt-2 text-3xl font-bold">{loading ? '—' : money(resumo?.valorProntoFaturar)}</p>
              <p className="mt-1 text-xs text-sky-100">{resumo?.guiasProntas || 0} guia(s) liberada(s) para composição de lote.</p>
              <Link to="/clinica/faturamento-tiss" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-sky-800">
                Abrir faturamento <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </section>

        {loading ? (
          <div className="flex justify-center rounded-2xl border bg-white py-16 shadow-sm">
            <Loader2 className="h-7 w-7 animate-spin text-sky-600" />
          </div>
        ) : (
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {cards.map(({ label, value, icon: Icon, hint, to }) => (
              <Link key={label} to={to} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium text-slate-500">{label}</p>
                    <p className="mt-2 text-3xl font-bold text-slate-900">{value}</p>
                    <p className="mt-1 text-xs text-slate-400">{hint}</p>
                  </div>
                  <div className="rounded-2xl bg-sky-50 p-3 text-sky-700 transition group-hover:bg-sky-100">
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </Link>
            ))}
          </section>
        )}

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4">
            <h2 className="font-semibold text-slate-900">Atalhos operacionais</h2>
            <p className="text-sm text-slate-500">Ações principais do fluxo clínico/TISS.</p>
          </div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {atalhos.map(({ to, title, description, icon: Icon }) => (
              <Link key={to} to={to} className="rounded-2xl border border-slate-200 p-4 transition hover:border-sky-200 hover:bg-sky-50/50">
                <div className="mb-3 inline-flex rounded-xl bg-slate-100 p-2 text-slate-700"><Icon className="h-5 w-5" /></div>
                <p className="font-semibold text-slate-900">{title}</p>
                <p className="mt-1 text-xs leading-5 text-slate-500">{description}</p>
              </Link>
            ))}
          </div>
        </section>

        <section className="grid gap-4 lg:grid-cols-4">
          {[
            ['1', 'Agenda', 'Paciente e convênio entram no fluxo.'],
            ['2', 'Atendimento', 'Profissional, CBO e dados clínicos são registrados.'],
            ['3', 'Guia e lote', 'TUSS, autorização e versão TISS são validados.'],
            ['4', 'Conciliação', 'Após protocolo/retorno, o financeiro assume o fluxo.'],
          ].map(([n, title, text]) => (
            <div key={n} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 text-xs font-bold text-white">{n}</div>
              <p className="font-semibold text-slate-900">{title}</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">{text}</p>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
