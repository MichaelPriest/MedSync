import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, CreditCard, Receipt, Wallet, MessageSquare, Settings, ArrowLeft, Building2, LogOut } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'
import { useTenant } from '../contexts/TenantContext'
import BackButton from '../components/layout/BackButton'

const subscriberLinks = [
  { to: '/assinante', label: 'Visão geral', icon: LayoutDashboard, end: true },
  { to: '/assinante/assinaturas', label: 'Assinaturas', icon: CreditCard },
  { to: '/assinante/faturas', label: 'Faturas', icon: Receipt },
  { to: '/assinante/pagamentos', label: 'Pagamentos', icon: Wallet },
  { to: '/assinante/solicitacoes', label: 'Atendimento', icon: MessageSquare },
]

export default function SubscriberLayout() {
  const { profile, logout } = useAuth()
  const { tenantAtual } = useTenant()
  const { pathname } = useLocation()
  const admin = profile?.role === 'admin_grupo'
  const portal = pathname.startsWith('/assinante')
  const links = [
    ...(admin ? subscriberLinks : []),
    { to: '/configuracoes/conta', label: 'Minha conta', icon: Settings },
  ]
  const navClass = ({ isActive }) => 'flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium ' +
    (isActive ? 'bg-sky-100 text-sky-900' : 'text-slate-600 hover:bg-slate-100')
  return (
    <div className="flex min-h-screen flex-col bg-slate-50 lg:h-screen lg:flex-row">
      <aside className="border-b border-slate-200 bg-white lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 px-5 py-5">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-700 text-white"><Building2 className="h-5 w-5" /></div>
          <div className="min-w-0">
            <p className="font-bold text-slate-900">MedSync</p>
            <p className="truncate text-xs text-slate-600">{admin ? 'Portal do assinante' : 'Minha conta'}</p>
          </div>
        </div>
        <nav aria-label="Menu da empresa" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden">
          {links.map(({to,label,icon:Icon,end}) => <NavLink key={to} to={to} end={end} className={navClass}><Icon aria-hidden="true" className="h-4 w-4 shrink-0" />{label}</NavLink>)}
        </nav>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 p-3 lg:mt-auto lg:flex-col lg:items-stretch">
          <NavLink to={'/escolher-empresa?trocar=1' + (portal ? '&acesso=assinante' : '')} className={navClass}><Building2 className="h-4 w-4" />Trocar empresa</NavLink>
          <NavLink to="/dashboard" className={navClass}><ArrowLeft className="h-4 w-4" />Voltar ao sistema</NavLink>
          <button type="button" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700" onClick={() => void logout()}><LogOut className="h-4 w-4" />Sair</button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col lg:overflow-hidden">
        <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <BackButton home={admin ? '/assinante' : '/dashboard'} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{tenantAtual?.nome || 'Minha empresa'}</p>
            <p className="truncate text-xs text-slate-500">{profile?.nome_completo || 'Usuário'}</p>
          </div>
        </header>
        <main className="min-w-0 flex-1 lg:overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
