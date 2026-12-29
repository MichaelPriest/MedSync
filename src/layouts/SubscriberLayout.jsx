import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react'
import {
  DashboardGeralIcon as LayoutDashboard, AssinaturasIcon as CreditCard,
  NotaFiscalIcon as Receipt, FinanceiroClinicoIcon as Wallet, AjudaIcon as MessageSquare,
  ConfiguracaoSistemaIcon as Settings, VoltarIcon as ArrowLeft, EmpresasIcon as Building2,
  SairIcon as LogOut,
} from '../components/layout/MedSyncCoreIcons'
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
  const [collapsed, setCollapsed] = useState(false)
  const admin = profile?.role === 'admin_grupo'
  const portal = pathname.startsWith('/assinante')
  const links = [
    ...(admin ? subscriberLinks : []),
    { to: '/configuracoes/conta', label: 'Minha conta', icon: Settings },
  ]
  const navClass = ({ isActive }) => 'flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-sky-500 ' +
    (collapsed ? 'lg:justify-center lg:px-2 ' : '') +
    (isActive ? 'bg-gradient-to-r from-sky-50 to-indigo-50 text-sky-700 font-semibold shadow-sm' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900')
  const current = links.find(link => link.to === pathname)?.label || 'Minha conta'
  const initials = (profile?.nome_completo || 'U').trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  const logo = tenantAtual?.configuracoes?.logo_url
  const labelClass = collapsed ? 'lg:sr-only' : ''
  return (
    <div className="flex min-h-screen flex-col bg-gray-50 text-gray-900 lg:h-screen lg:flex-row">
      <aside className={'border-b border-gray-100 bg-white shadow-sm lg:flex lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r lg:transition-[width] ' + (collapsed ? 'lg:w-20' : 'lg:w-64')}>
        <div className={'flex h-[72px] shrink-0 items-center gap-3 border-b border-gray-100 px-4 ' + (collapsed ? 'lg:justify-center' : 'justify-between')}>
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center" aria-hidden="true">
              <span className="absolute h-8 w-3 rounded-full bg-gradient-to-b from-cyan-400 to-blue-600" />
              <span className="absolute h-3 w-8 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600" />
            </div>
            <div className={'min-w-0 ' + (collapsed ? 'lg:hidden' : '')}>
              <div className="text-[21px] font-extrabold tracking-[-0.03em] text-gray-950">MedSync</div>
              <p className="-mt-0.5 truncate text-[11px] font-medium text-gray-500">{admin ? 'Portal do assinante' : 'Minha conta'}</p>
            </div>
          </div>
          {!collapsed && <button type="button" onClick={()=>setCollapsed(true)} aria-label="Recolher menu" className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 shadow-sm transition hover:bg-gray-50 lg:flex"><ChevronLeft className="h-4 w-4" /></button>}
        </div>
        {collapsed && <button type="button" onClick={()=>setCollapsed(false)} aria-label="Expandir menu" className="mx-auto mt-3 hidden h-8 w-8 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-500 hover:bg-gray-50 lg:flex"><ChevronRight className="h-4 w-4" /></button>}
        <div className={'mx-3 mt-4 mb-2 hidden items-center gap-3 rounded-xl border border-gray-100 bg-gray-50 p-3 lg:flex ' + (collapsed ? 'lg:justify-center lg:px-1' : '')} title={tenantAtual?.nome || 'Minha empresa'}>
          {logo ? <img src={logo} alt="" className="h-8 w-8 shrink-0 rounded-lg object-contain" /> : <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white"><Building2 className="h-4 w-4" /></div>}
          <div className={'min-w-0 flex-1 ' + (collapsed ? 'lg:hidden' : '')}><p className="text-xs text-gray-500">Empresa selecionada</p><p className="truncate text-sm font-semibold">{tenantAtual?.nome || 'Minha empresa'}</p></div>
        </div>
        <nav aria-label="Menu da empresa" className="flex flex-1 gap-1 overflow-x-auto px-3 py-3 lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden">
          {links.map(({to,label,icon:Icon,end}) => <NavLink key={to} to={to} end={end} className={navClass} title={label}><Icon aria-hidden="true" className="h-5 w-5 shrink-0" /><span className={labelClass}>{label}</span></NavLink>)}
        </nav>
        <div className="flex flex-wrap items-center gap-1 border-t border-gray-100 px-3 py-3 lg:mt-auto lg:flex-col lg:items-stretch">
          <NavLink to={'/escolher-empresa?trocar=1' + (portal ? '&acesso=assinante' : '')} className={navClass} title="Trocar empresa"><Building2 className="h-5 w-5 shrink-0" /><span className={labelClass}>Trocar empresa</span></NavLink>
          <NavLink to="/dashboard" className={navClass} title="Voltar ao sistema"><ArrowLeft className="h-5 w-5 shrink-0" /><span className={labelClass}>Voltar ao sistema</span></NavLink>
          <button type="button" title="Sair" className={'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-600 hover:bg-rose-50 hover:text-rose-700 ' + (collapsed ? 'lg:justify-center lg:px-2' : '')} onClick={() => void logout()}><LogOut className="h-5 w-5 shrink-0" /><span className={labelClass}>Sair</span></button>
        </div>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col lg:overflow-hidden">
        <header className="sticky top-0 z-20 flex min-h-[72px] shrink-0 items-center gap-3 border-b border-gray-100 bg-white px-4 py-3 shadow-sm sm:px-6">
          <BackButton home={admin ? '/assinante' : '/dashboard'} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs text-gray-500">{tenantAtual?.nome || 'Minha empresa'}</p>
            <p className="truncate bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-base font-bold text-transparent">{current}</p>
          </div>
          <NavLink to="/configuracoes/conta" className="flex shrink-0 items-center gap-3 rounded-xl p-1.5 hover:bg-gray-50" aria-label="Minha conta">
            {profile?.avatar_url ? <img src={profile.avatar_url} alt="" className="h-9 w-9 rounded-full object-cover" /> : <span className="grid h-9 w-9 place-items-center rounded-full bg-gradient-to-br from-sky-500 to-indigo-600 text-xs font-bold text-white">{initials}</span>}
            <span className="hidden max-w-[160px] truncate text-sm font-medium sm:block">{profile?.nome_completo || 'Usuário'}</span>
            <ChevronDown className="hidden h-4 w-4 text-gray-400 sm:block" />
          </NavLink>
        </header>
        <main className="min-w-0 flex-1 lg:overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
