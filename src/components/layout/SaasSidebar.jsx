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
  Users,
  FileText,
  HelpCircle,
  LogOut,
  Bell,
  Star
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { useAuth } from '../../contexts/AuthContext'

export default function SaasSidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const { signOut } = useAuth()

  useEffect(() => {
    const savedState = localStorage.getItem('saas_sidebar_collapsed')
    if (savedState !== null) {
      setCollapsed(savedState === 'true')
    }
  }, [])

  const toggleSidebar = () => {
    const newState = !collapsed
    setCollapsed(newState)
    localStorage.setItem('saas_sidebar_collapsed', newState)
  }

  const menuItems = [
    { href: '/dashboard-saas', label: 'Dashboard', icon: LayoutDashboard, badge: null },
    { href: '/tenants', label: 'Empresas', icon: Building2, badge: null },
    { href: '/assinaturas', label: 'Assinaturas', icon: CreditCard, badge: null },
    { href: '/faturamento', label: 'Faturamento', icon: TrendingUp, badge: null },
    { href: '/planos', label: 'Planos', icon: Crown, badge: 'Novo' },
    { href: '/relatorios-saas', label: 'Relatórios', icon: BarChart3, badge: null },
    { href: '/usuarios-saas', label: 'Usuários', icon: Users, badge: null },
    { href: '/configuracoes/conta', label: 'Configurações', icon: Settings, badge: null },
  ]

  const bottomItems = [
    { href: '/ajuda', label: 'Ajuda', icon: HelpCircle },
    { href: '/suporte', label: 'Suporte', icon: FileText },
  ]

  return (
    <aside className={`bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 text-white flex flex-col transition-all duration-300 shadow-2xl ${
      collapsed ? 'w-20' : 'w-72'
    }`}>
      {/* Logo Area - Design Aprimorado */}
      <div className={`p-5 border-b border-gray-700/50 ${collapsed ? 'px-2' : 'px-5'}`}>
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'space-x-3'}`}>
          <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Shield className="w-6 h-6 text-white" />
          </div>
          {!collapsed && (
            <div className="flex-1">
              <span className="font-bold text-xl bg-gradient-to-r from-white to-gray-300 bg-clip-text text-transparent">
                MedSync
              </span>
              <div className="flex items-center gap-1 mt-0.5">
                <span className="text-xs text-blue-400">●</span>
                <span className="text-xs text-gray-400">SaaS Admin</span>
                <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full ml-2">
                  Pro
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
      
      {/* Menu Principal */}
      <nav className="flex-1 px-3 py-6 overflow-y-auto">
        <div className="space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.href}
                to={item.href}
                className={({ isActive }) => `
                  group flex items-center ${collapsed ? 'justify-center' : 'justify-between'} 
                  px-3 py-2.5 rounded-xl transition-all duration-200 relative
                  ${isActive 
                    ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-500/25' 
                    : 'text-gray-300 hover:bg-gray-700/50 hover:text-white'
                  }
                `}
                title={collapsed ? item.label : ''}
              >
                <div className={`flex items-center ${collapsed ? 'justify-center' : 'space-x-3'}`}>
                  <Icon className={`w-5 h-5 flex-shrink-0 transition-transform group-hover:scale-110 ${
                    collapsed ? '' : ''
                  }`} />
                  {!collapsed && <span className="font-medium">{item.label}</span>}
                </div>
                {!collapsed && item.badge && (
                  <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full font-medium">
                    {item.badge}
                  </span>
                )}
                {collapsed && item.badge && (
                  <span className="absolute -top-1 -right-1 w-2 h-2 bg-amber-500 rounded-full"></span>
                )}
              </NavLink>
            )
          })}
        </div>

        {/* Separador */}
        {!collapsed && (
          <div className="my-6 border-t border-gray-700/50">
            <p className="text-xs text-gray-500 mt-4 mb-2 px-3">SUPORTE</p>
          </div>
        )}
        {collapsed && <div className="my-4 border-t border-gray-700/50"></div>}

        {/* Itens do rodapé no menu */}
        <div className="space-y-1">
          {bottomItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.href}
                to={item.href}
                className={({ isActive }) => `
                  flex items-center ${collapsed ? 'justify-center' : 'space-x-3'} 
                  px-3 py-2.5 rounded-xl transition-all duration-200
                  ${isActive 
                    ? 'bg-gray-700/50 text-white' 
                    : 'text-gray-400 hover:bg-gray-700/50 hover:text-white'
                  }
                `}
                title={collapsed ? item.label : ''}
              >
                <Icon className="w-5 h-5 flex-shrink-0" />
                {!collapsed && <span className="text-sm">{item.label}</span>}
              </NavLink>
            )
          })}
        </div>
      </nav>
      
      {/* Footer com ações */}
      <div className="p-4 border-t border-gray-700/50 space-y-2">
        {/* Notificações (mobile) */}
        {!collapsed && (
          <button className="w-full flex items-center space-x-3 px-3 py-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-xl transition-all duration-200">
            <Bell className="w-5 h-5" />
            <span className="text-sm">Notificações</span>
            <span className="ml-auto bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full">3</span>
          </button>
        )}
        {collapsed && (
          <button className="w-full flex justify-center px-3 py-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-xl transition-all duration-200 relative">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1 right-2 w-2 h-2 bg-red-500 rounded-full"></span>
          </button>
        )}

        {/* Botão Logout */}
        <button
          onClick={signOut}
          className={`w-full flex items-center ${collapsed ? 'justify-center' : 'space-x-3'} 
            px-3 py-2 text-gray-400 hover:text-red-400 hover:bg-red-500/10 rounded-xl transition-all duration-200`}
          title={collapsed ? 'Sair' : 'Sair'}
        >
          <LogOut className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span className="text-sm">Sair</span>}
        </button>

        {/* Botão Collapse */}
        <button
          onClick={toggleSidebar}
          className={`w-full flex items-center ${collapsed ? 'justify-center' : 'justify-between'} 
            px-3 py-2 text-gray-400 hover:text-white hover:bg-gray-700/50 rounded-xl transition-all duration-200 mt-2`}
          title={collapsed ? 'Expandir' : 'Recolher'}
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <>
              <span className="text-sm">Recolher menu</span>
              <ChevronLeft className="w-4 h-4" />
            </>
          )}
        </button>

        {/* Versão do sistema */}
        {!collapsed && (
          <div className="mt-4 pt-2 text-center">
            <p className="text-xs text-gray-600">
              Versão 2.0.0
            </p>
            <p className="text-xs text-gray-600 mt-0.5">
              © 2024 MedSync
            </p>
          </div>
        )}
        {collapsed && (
          <div className="mt-4 pt-2 text-center">
            <p className="text-xs text-gray-600">
              v2.0
            </p>
          </div>
        )}
      </div>
    </aside>
  )
}
