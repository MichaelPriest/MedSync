import { NavLink } from 'react-router-dom'
import { BookOpen, CalendarDays, FileText, Layers3, ShieldCheck, Stethoscope, UserCog, UsersRound } from 'lucide-react'

const links = [
  { to: '/clinica/pacientes', label: 'Pacientes', icon: UsersRound },
  { to: '/clinica/profissionais', label: 'Profissionais', icon: UserCog },
  { to: '/clinica/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/clinica/atendimentos', label: 'Atendimentos', icon: Stethoscope },
  { to: '/clinica/autorizacoes', label: 'Autorizações', icon: ShieldCheck },
  { to: '/clinica/prontuario', label: 'Prontuário', icon: BookOpen },
  { to: '/clinica/faturamento-tiss', label: 'Faturamento TISS', icon: FileText },
  { to: '/clinica/lotes-tiss', label: 'Lotes TISS', icon: Layers3 },
]

export default function ClinicaTissNav() {
  return (
    <div className="rounded-2xl border border-sky-100 bg-white p-2 shadow-sm">
      <div className="flex gap-2 overflow-x-auto">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={({ isActive }) => `inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-sky-600 text-white' : 'text-gray-600 hover:bg-sky-50 hover:text-sky-700'}`}>
            <Icon className="h-4 w-4" />{label}
          </NavLink>
        ))}
      </div>
    </div>
  )
}
