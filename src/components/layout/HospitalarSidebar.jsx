import { NavLink } from 'react-router-dom'
import { UserRound, Stethoscope, Building2, Receipt, Layers, FileSpreadsheet, Wallet, CheckCheck, Cpu, Boxes, FileHeart, BedDouble, CalendarDays, FlaskConical, Pill, AlertOctagon, Activity, Link2, ShieldCheck, Cross } from 'lucide-react'

const itens = [
  { to: '/hospitalar/hub', label: 'Hub Hospitalar', icon: Boxes },
  { to: '/hospitalar/comandos', label: 'Kernel Tasy/MV', icon: Cpu },
  { to: '/hospitalar/pacientes', label: 'Pacientes', icon: UserRound },
  { to: '/hospitalar/cadastro', label: 'Cadastro', icon: Building2 },
  { to: '/hospitalar/atendimento', label: 'Atendimento', icon: Stethoscope },
  { to: '/hospitalar/prontuario', label: 'Prontuário', icon: FileHeart },
  { to: '/hospitalar/assistencial', label: 'Assistencial', icon: Activity },
  { to: '/hospitalar/leitos', label: 'Leitos', icon: BedDouble },
  { to: '/hospitalar/agenda', label: 'Agenda', icon: CalendarDays },
  { to: '/hospitalar/exames', label: 'Exames', icon: FlaskConical },
  { to: '/hospitalar/farmacia', label: 'Farmácia', icon: Pill },
  { to: '/hospitalar/faturamento', label: 'Faturamento TISS', icon: Receipt },
  { to: '/hospitalar/lotes', label: 'Lotes', icon: Layers },
  { to: '/hospitalar/relacao-contas', label: 'Relação Contas', icon: FileSpreadsheet },
  { to: '/hospitalar/glosas', label: 'Glosas', icon: AlertOctagon },
  { to: '/hospitalar/baixa', label: 'Baixa', icon: CheckCheck },
  { to: '/hospitalar/financeiro', label: 'Financeiro', icon: Wallet },
  { to: '/hospitalar/bi', label: 'BI/Analytics', icon: Activity },
  { to: '/hospitalar/integracoes', label: 'Integrações', icon: Link2 },
  { to: '/hospitalar/seguranca', label: 'Segurança', icon: ShieldCheck },
  { to: '/hospitalar/cirurgia-telemedicina', label: 'Cirurgia/Telemed', icon: Cross }
]

export default function HospitalarSidebar() {
  return (
    <aside className="w-72 bg-slate-900 text-slate-100 p-4">
      <h2 className="font-bold text-lg mb-4">Hospitalar TISS/TUSS</h2>
      <nav className="space-y-1">
        {itens.map((item) => {
          const Icon = item.icon
          return (
            <NavLink key={item.to} to={item.to} className={({ isActive }) => `flex items-center gap-2 px-3 py-2 rounded-lg text-sm ${isActive ? 'bg-blue-600' : 'hover:bg-slate-800'}`}>
              <Icon className="w-4 h-4" /> {item.label}
            </NavLink>
          )
        })}
      </nav>
    </aside>
  )
}
