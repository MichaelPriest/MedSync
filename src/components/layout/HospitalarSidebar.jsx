import { NavLink } from 'react-router-dom'
import { UserRound, Stethoscope, Building2, Receipt, Layers, FileSpreadsheet, Wallet, CheckCheck, Cpu } from 'lucide-react'

const itens = [
  { to: '/hospitalar/comandos', label: 'Kernel Tasy/MV', icon: Cpu },
  { to: '/hospitalar/pacientes', label: 'Pacientes', icon: UserRound },
  { to: '/hospitalar/cadastro', label: 'Cadastro', icon: Building2 },
  { to: '/hospitalar/atendimento', label: 'Atendimento', icon: Stethoscope },
  { to: '/hospitalar/faturamento', label: 'Faturamento TISS', icon: Receipt },
  { to: '/hospitalar/lotes', label: 'Lotes', icon: Layers },
  { to: '/hospitalar/relacao-contas', label: 'Relação Contas', icon: FileSpreadsheet },
  { to: '/hospitalar/baixa', label: 'Baixa', icon: CheckCheck },
  { to: '/hospitalar/financeiro', label: 'Financeiro', icon: Wallet }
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
