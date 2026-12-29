import { NavLink } from 'react-router-dom'
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  TrendingUp,
  Settings,
  Crown,
  ChevronLeft,
  ChevronRight,
  Shield,
  BarChart3,
  HelpCircle,
  LogOut,
  ArrowLeft,
  Layers3,
  Gauge,
  ServerCog,
  Users,
  ShieldCheck
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import MedSyncSidebarIcon from './MedSyncSidebarIcons'

const platformItems = [
  { href: '/dashboard-saas', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/saas/atendimento', label: 'Atendimento', icon: HelpCircle },
  { href: '/saas/vinculos', label: 'Vínculos', icon: Users },
  { href: '/tenants', label: 'Empresas', icon: Building2 },
  { href: '/assinaturas', label: 'Assinaturas', icon: CreditCard },
  { href: '/faturamento', label: 'Faturamento', icon: TrendingUp },
  { href: '/saas/billing', label: 'Billing', icon: ServerCog },
  { href: '/planos', label: 'Planos', icon: Crown },
  { href: '/saas/funcionalidades', label: 'Funcionalidades', icon: Layers3 },
  { href: '/saas/uso', label: 'Uso & Limites', icon: Gauge },
  { href: '/saas/leads', label: 'Leads', icon: Users },
  { href: '/saas/administradores', label: 'Administradores', icon: ShieldCheck },
  { href: '/relatorios-saas', label: 'Relatórios', icon: BarChart3 }
]

export default function SaasSidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const [avatarError, setAvatarError] = useState(false)
  const { signOut, isPlatformAdmin, profile } = useAuth()

  useEffect(() => setAvatarError(false), [profile?.avatar_url])

  useEffect(() => {
    const savedState = localStorage.getItem('saas_sidebar_collapsed')
    if (savedState !== null) setCollapsed(savedState === 'true')
  }, [])

  const toggleSidebar = () => {
    const next = !collapsed
    setCollapsed(next)
    localStorage.setItem('saas_sidebar_collapsed', String(next))
  }

  const menuItems = useMemo(() => {
    if (!isPlatformAdmin) {
      return [
        ...(profile?.role === 'admin_grupo' ? [{ href: '/assinante', label: 'Portal do assinante', icon: CreditCard }] : []),
        { href: '/configuracoes/conta', label: 'Minha Conta', icon: Settings },
        { href: '/dashboard', label: 'Voltar ao Sistema', icon: ArrowLeft }
      ]
    }
    return [...platformItems, { href: '/configuracoes/conta', label: 'Minha Conta', icon: Settings }]
  }, [isPlatformAdmin, profile?.role])

  return (
    <aside className={`bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white flex flex-col transition-all duration-300 shadow-2xl ${collapsed ? 'w-20' : 'w-72'}`}>
      <div className={`p-5 border-b border-gray-700/50 ${collapsed ? 'px-2' : 'px-5'}`}>
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'space-x-3'}`}>
          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Shield className="w-6 h-6 text-white" />
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <span className="font-bold text-xl bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">MedSync</span>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-blue-400">●</span>
                <span className="text-xs text-gray-400">{isPlatformAdmin ? 'Administração SaaS' : 'Configurações da Conta'}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <nav className="flex-1 px-3 py-6 overflow-y-auto">
        {isPlatformAdmin && !collapsed && <p className="flex items-center gap-2 px-3 pb-2 text-[11px] font-semibold tracking-[0.12em] text-gray-400 uppercase"><MedSyncSidebarIcon section="Plataforma" compact onDark/>Plataforma</p>}
        <div className="space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink key={item.href} to={item.href} aria-label={item.label} title={collapsed ? item.label : ''} className={({ isActive }) => `group flex items-center ${collapsed ? 'justify-center' : 'space-x-3'} px-3 py-2.5 rounded-xl transition-all duration-200 ${isActive ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25' : 'text-gray-300 hover:bg-gray-700/50 hover:text-white'}`}>
                {({ isActive }) => <><MedSyncSidebarIcon href={item.href==='/dashboard'?'voltar':item.href} fallback={Icon} active={isActive} onDark/>{!collapsed && <span className="font-medium">{item.label}</span>}</>}
              </NavLink>
            )
          })}
        </div>

        <div className="my-5 border-t border-gray-700/50" />
        <NavLink to="/ajuda" title={collapsed ? 'Ajuda' : ''} className={({ isActive }) => `flex items-center ${collapsed ? 'justify-center' : 'space-x-3'} px-3 py-2.5 rounded-xl transition-all ${isActive ? 'bg-gray-700/50 text-white' : 'text-gray-400 hover:bg-gray-700/50 hover:text-white'}`}>
          <MedSyncSidebarIcon href="/ajuda" fallback={HelpCircle} onDark/>
          {!collapsed && <span className="text-sm">Ajuda</span>}
        </NavLink>
      </nav>

      <div className="p-4 border-t border-gray-700/50 space-y-2">
        {profile && (
          <NavLink
            to="/configuracoes/conta"
            className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'} rounded-xl px-3 py-2 text-gray-300 transition hover:bg-gray-700/50 hover:text-white`}
            title={profile.nome_completo || profile.nome || 'Minha Conta'}
          >
            <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 font-semibold text-white ring-2 ring-gray-700">
              {(profile.nome_completo || profile.nome)?.[0]?.toUpperCase() || 'U'}
              {profile.avatar_url && !avatarError && (
                <img
                  src={profile.avatar_url}
                  alt="Foto do usuário"
                  className="absolute inset-0 h-full w-full object-cover"
                  onError={() => setAvatarError(true)}
                />
              )}
            </div>
            {!collapsed && (
              <div className="min-w-0 text-left">
                <p className="truncate text-sm font-medium">{profile.nome_completo || profile.nome || 'Usuário'}</p>
                <p className="truncate text-xs text-gray-500">{profile.email || ''}</p>
              </div>
            )}
          </NavLink>
        )}
        <button type="button" onClick={signOut} className={`w-full flex items-center ${collapsed ? 'justify-center' : 'space-x-3'} px-3 py-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all`} title="Sair">
          <MedSyncSidebarIcon href="sair" fallback={LogOut} onDark/>
          {!collapsed && <span className="text-sm">Sair</span>}
        </button>
        <button type="button" onClick={toggleSidebar} className={`w-full flex items-center ${collapsed ? 'justify-center' : 'justify-between'} px-3 py-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-xl transition-all`} title={collapsed ? 'Expandir' : 'Recolher'}>
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <><span className="text-sm">Recolher menu</span><ChevronLeft className="w-4 h-4" /></>}
        </button>
        {!collapsed && <div className="pt-3 text-center text-xs text-gray-600">MedSync SaaS • acesso segregado</div>}
      </div>
    </aside>
  )
}
