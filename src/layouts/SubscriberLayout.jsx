import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { LayoutDashboard, CreditCard, Receipt, Wallet, MessageSquare, Settings, ArrowLeft, Building2, LogOut, ChevronDown } from 'lucide-react'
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
  const navClass = ({ isActive }) => 'flex shrink-0 items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-sky-500 ' +
    (isActive ? 'bg-sky-50 text-sky-800 font-semibold ring-1 ring-inset ring-sky-100' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')
  const current = links.find(link => link.to === pathname)?.label || 'Minha conta'
  const initials = (profile?.nome_completo || 'U').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  return (
    <div className="flex min-h-screen flex-col bg-[#f4f7fb] text-slate-900 lg:h-screen lg:flex-row">
      <aside className="border-b border-slate-200 bg-white lg:flex lg:w-[264px] lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 px-5 py-6">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-700 text-white shadow-sm"><Building2 className="h-5 w-5" /></div>
          <div className="min-w-0">
            <p className="text-lg font-bold tracking-tight text-slate-900">Med<span className="text-sky-700">Sync</span></p>
            <p className="truncate text-xs text-slate-600">{admin ? 'Portal do assinante' : 'Minha conta'}</p>
          </div>
        </div>
        <div className="mx-3 mb-4 hidden items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 lg:flex">
          <Building2 className="h-5 w-5 shrink-0 text-sky-700" />
          <div className="min-w-0 flex-1"><p className="text-xs text-slate-500">Empresa selecionada</p><p className="truncate text-sm font-semibold">{tenantAtual?.nome || 'Minha empresa'}</p></div>
        </div>
        <nav aria-label="Menu da empresa" className="flex gap-1 overflow-x-auto px-3 pb-4 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden">
          {links.map(({to,label,icon:Icon,end}) => <NavLink key={to} to={to} end={end} className={navClass}><Icon aria-hidden="true" className="h-4 w-4 shrink-0" />{label}</NavLink>)}
        </nav>
        <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 px-3 py-3 lg:mt-auto lg:flex-col lg:items-stretch">
          <NavLink to={'/escolher-empresa?trocar=1' + (portal ? '&acesso=assinante' : '')} className={navClass}><Building2 className="h-4 w-4" />Trocar empresa</NavLink>
          <NavLink to="/dashboard" className={navClass}><ArrowLeft className="h-4 w-4" />Voltar ao sistema</NavLink>
          <button type="button" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700" onClick={() => void logout()}><LogOut className="h-4 w-4" />Sair</button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col lg:overflow-hidden">
        <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
          <BackButton home={admin ? '/assinante' : '/dashboard'} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-slate-500">{tenantAtual?.nome || 'Minha empresa'}</p>
            <p className="truncate text-sm font-semibold text-slate-900">{current}</p>
          </div>
          <NavLink to="/configuracoes/conta" className="flex shrink-0 items-center gap-3 rounded-xl p-1.5 hover:bg-slate-100" aria-label="Minha conta">
            <span className="grid h-9 w-9 place-items-center rounded-full bg-sky-100 text-xs font-bold text-sky-800">{initials}</span>
            <span className="hidden max-w-[160px] truncate text-sm font-medium sm:block">{profile?.nome_completo || 'Usuário'}</span>
            <ChevronDown className="hidden h-4 w-4 text-slate-400 sm:block" />
          </NavLink>
        </header>
        <main className="min-w-0 flex-1 lg:overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
