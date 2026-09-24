import { NavLink } from 'react-router-dom'
import { BookOpen, CalendarDays, FileText, Gauge, Layers3, ShieldCheck, Stethoscope, UserCog, UsersRound } from 'lucide-react'
import { useEntitlements } from '../../contexts/EntitlementsContext'

const links = [
  { to: '/clinica', label: 'Visão geral', icon: Gauge, feature: 'clinica_dashboard', end: true },
  { to: '/clinica/pacientes', label: 'Pacientes', icon: UsersRound, feature: 'clinica_pacientes' },
  { to: '/clinica/profissionais', label: 'Profissionais', icon: UserCog, feature: 'clinica_profissionais' },
  { to: '/clinica/agenda', label: 'Agenda', icon: CalendarDays, feature: 'clinica_agenda' },
  { to: '/clinica/atendimentos', label: 'Atendimentos', icon: Stethoscope, feature: 'clinica_atendimentos' },
  { to: '/clinica/autorizacoes', label: 'Autorizações', icon: ShieldCheck, feature: 'clinica_autorizacoes' },
  { to: '/clinica/prontuario', label: 'Prontuário', icon: BookOpen, feature: 'clinica_prontuario' },
  { to: '/clinica/faturamento-tiss', label: 'Faturamento', icon: FileText, feature: 'clinica_faturamento_tiss' },
  { to: '/clinica/lotes-tiss', label: 'Lotes TISS', icon: Layers3, feature: 'clinica_lotes_tiss' },
]

export default function ClinicaTissNav() {
  const { hasFeature, hasProduct } = useEntitlements()
  const visible = links.filter((item) => hasFeature(item.feature))

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-col gap-3 border-b border-slate-100 bg-gradient-to-r from-sky-50 via-white to-cyan-50 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-sky-600 text-white shadow-sm">
            <Stethoscope className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900">MedSync Clínica</p>
            <p className="text-xs text-slate-500">Operação assistencial + faturamento TISS</p>
          </div>
        </div>
        {hasProduct('conciliacao') && (
          <div className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-100">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Integrado à Conciliação
          </div>
        )}
      </div>
      <div className="flex gap-1 overflow-x-auto p-2">
        {visible.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'}`
            }
          >
            <Icon className="h-4 w-4" />
            {label}
          </NavLink>
        ))}
      </div>
    </div>
  )
}
