import { NavLink } from 'react-router-dom'
import MedSyncSidebarIcon from '../layout/MedSyncSidebarIcons'
import { AtendimentoClinicoIcon } from '../layout/MedSyncCoreIcons'
import {
  BookOpen, CalendarDays, FileText, FileWarning, Layers3, LayoutDashboard, ShieldCheck,
  Sparkles, Stethoscope, Tablet, UserCog, UsersRound, WalletCards
} from 'lucide-react'
import { useEntitlements } from '../../contexts/EntitlementsContext'

const links = [
  { to: '/clinica', label: 'Visão geral', icon: LayoutDashboard, feature: 'clinica_dashboard', end: true },
  { to: '/clinica/pacientes', label: 'Pacientes', icon: UsersRound, feature: 'clinica_pacientes' },
  { to: '/clinica/profissionais', label: 'Profissionais', icon: UserCog, feature: 'clinica_profissionais' },
  { to: '/clinica/agenda', label: 'Agenda', icon: CalendarDays, feature: 'clinica_agenda' },
  { to: '/clinica/recepcao-tablet', label: 'Recepção tablet', icon: Tablet, feature: 'clinica_agenda' },
  { to: '/clinica/atendimentos', label: 'Atendimentos', icon: Stethoscope, feature: 'clinica_atendimentos' },
  { to: '/clinica/autorizacoes', label: 'Autorizações', icon: ShieldCheck, feature: 'clinica_autorizacoes' },
  { to: '/clinica/prontuario', label: 'Prontuário', icon: BookOpen, feature: 'clinica_prontuario' },
  { to: '/clinica/faturamento-tiss', label: 'Faturamento', icon: FileText, feature: 'clinica_faturamento_tiss' },
  { to: '/clinica/modelos-tiss', label: 'Modelos TISS', icon: FileText, feature: 'clinica_faturamento_tiss' },
  { to: '/clinica/lotes-tiss', label: 'Lotes TISS', icon: Layers3, feature: 'clinica_lotes_tiss' },
  { to: '/clinica/glosas-recursos', label: 'Glosas e recursos', icon: FileWarning, feature: 'clinica_faturamento_tiss' },
  { to: '/clinica/financeiro', label: 'Financeiro', icon: WalletCards, feature: 'clinica_faturamento_tiss' },
]

export default function ClinicaTissNav() {
  const { hasFeature, hasProduct } = useEntitlements()
  const visible = links.filter((item) => hasFeature(item.feature))

  return (
    <div className="sticky top-[72px] z-30 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 shadow-sm backdrop-blur-xl">
      <div className="flex flex-col gap-3 border-b border-slate-100 bg-gradient-to-r from-sky-50/90 via-white to-indigo-50/80 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-lg shadow-sky-200/70">
            <AtendimentoClinicoIcon className="h-5 w-5" />
            <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-sky-600 shadow">
              <Sparkles className="h-2.5 w-2.5" />
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="truncate text-sm font-bold text-slate-950">MedSync Clínica</p>
              <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-700">TISS</span>
            </div>
            <p className="truncate text-xs text-slate-500">Operação assistencial integrada ao ecossistema MedSync</p>
          </div>
        </div>

        {hasProduct('conciliacao') && (
          <div className="inline-flex w-fit items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-100">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-50" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            Integrado à Conciliação
          </div>
        )}
      </div>

      <div className="flex gap-1.5 overflow-x-auto px-2 py-2 scrollbar-thin">
        {visible.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `group inline-flex min-h-11 shrink-0 touch-manipulation items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all duration-200 md:min-h-12 ${isActive
                ? 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-md shadow-sky-200/70'
                : 'text-slate-600 hover:-translate-y-0.5 hover:bg-slate-100 hover:text-slate-950'}`
            }
          >
            {({isActive})=><><MedSyncSidebarIcon href={to} fallback={Icon} active={isActive} compact/>{label}</>}
          </NavLink>
        ))}
      </div>
    </div>
  )
}
