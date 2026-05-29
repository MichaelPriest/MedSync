import { NavLink } from 'react-router-dom'
import { 
  LayoutDashboard, 
  Building2, 
  FileText, 
  BarChart3,
  Settings,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Stethoscope,
  HelpCircle,
  Bell,
  Shield,
  Sparkles,
  ClipboardList,
  Table2,
  UserRound,
  WalletCards
} from 'lucide-react'
import { useState, useEffect } from 'react'
import { useTenant } from '../../contexts/TenantContext'

export default function AppSidebar() {
  const { tenantAtual } = useTenant()
  const [collapsed, setCollapsed] = useState(false)
  const [logoError, setLogoError] = useState(false)
  const [tenantLogo, setTenantLogo] = useState(null)

  // Carregar estado do colapso
  useEffect(() => {
    const savedState = localStorage.getItem('sidebar_collapsed')
    if (savedState !== null) {
      setCollapsed(savedState === 'true')
    }
  }, [])

  // Salvar estado do colapso
  const toggleSidebar = () => {
    const newState = !collapsed
    setCollapsed(newState)
    localStorage.setItem('sidebar_collapsed', newState)
  }

  // Carregar logo do tenant
  useEffect(() => {
    const loadLogo = () => {
      if (tenantAtual?.configuracoes?.logo_url) {
        setTenantLogo(tenantAtual.configuracoes.logo_url)
        return
      }
      const savedLogo = localStorage.getItem('tenant_logo')
      if (savedLogo) {
        setTenantLogo(savedLogo)
        return
      }
      setTenantLogo(null)
    }
    loadLogo()
  }, [tenantAtual])

  useEffect(() => {
    setLogoError(false)
  }, [tenantLogo])

  // Obter cor do plano
  const getPlanColor = () => {
    const plan = tenantAtual?.plano?.toUpperCase()
    switch(plan) {
      case 'ENTERPRISE': return 'from-purple-500 to-indigo-500'
      case 'PRO': return 'from-sky-500 to-blue-500'
      case 'BASIC': return 'from-emerald-500 to-teal-500'
      default: return 'from-gray-500 to-gray-600'
    }
  }

  // Menu do sistema (para clientes)
  const menuItems = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, color: 'text-sky-600' },
    { href: '/conciliacao', label: 'Conciliações', icon: FileText, color: 'text-indigo-600' },
    { href: '/unidades', label: 'Unidades', icon: Building2, color: 'text-emerald-600' },
    { href: '/convenios', label: 'Convênios', icon: CreditCard, color: 'text-purple-600' },
    { href: '/tiss/faturamento', label: 'Faturamento TISS', icon: WalletCards, color: 'text-sky-600' },
    { href: '/tiss/atendimento', label: 'Atendimento', icon: Stethoscope, color: 'text-emerald-600' },
    { href: '/tiss/pacientes', label: 'Pacientes', icon: UserRound, color: 'text-violet-600' },
    { href: '/tiss/procedimentos', label: 'Procedimentos', icon: ClipboardList, color: 'text-amber-600' },
    { href: '/tiss/tabelas', label: 'Tabelas TISS', icon: Table2, color: 'text-rose-600' },
    { href: '/relatorios', label: 'Relatórios', icon: BarChart3, color: 'text-amber-600' },
    { href: '/notificacoes', label: 'Notificações', icon: Bell, color: 'text-rose-600' },
  ]

  return (
    <aside className={`bg-white border-r border-gray-100 flex flex-col transition-all duration-300 shadow-sm ${
      collapsed ? 'w-20' : 'w-64'
    }`}>
      {/* Logo Area */}
      <div className={`p-4 border-b border-gray-100 ${collapsed ? 'px-2' : 'px-5'}`}>
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'}`}>
          {tenantLogo && !logoError ? (
            <img 
              src={tenantLogo} 
              alt={tenantAtual?.nome || 'Logo'} 
              className={`object-contain rounded-xl shadow-md ${collapsed ? 'w-10 h-10' : 'w-12 h-12'}`}
              onError={() => setLogoError(true)}
            />
          ) : (
            <div className={`bg-gradient-to-br from-sky-500 to-indigo-500 rounded-xl flex items-center justify-center shadow-md ${
              collapsed ? 'w-10 h-10' : 'w-12 h-12'
            }`}>
              <Shield className="w-6 h-6 text-white" />
            </div>
          )}
          {!collapsed && (
            <div className="flex-1">
              <div className="flex items-center gap-1">
                <span className="font-bold text-xl bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent">
                  MedSync
                </span>
                <Sparkles className="w-3 h-3 text-amber-500" />
              </div>
              {tenantAtual?.plano && (
                <span className={`text-xs px-2 py-0.5 rounded-full bg-gradient-to-r ${getPlanColor()} text-white shadow-sm inline-block mt-1`}>
                  {tenantAtual.plano.toUpperCase()}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* Menu Items */}
      <nav className="flex-1 px-3 py-6 overflow-y-auto">
        <div className="space-y-1">
          {menuItems.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.href}
                to={item.href}
                className={({ isActive }) => `
                  group flex items-center ${collapsed ? 'justify-center' : 'gap-3'} 
                  px-3 py-2.5 rounded-xl transition-all duration-200
                  ${isActive 
                    ? 'bg-gradient-to-r from-sky-50 to-indigo-50 text-sky-700 shadow-sm' 
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }
                `}
                title={collapsed ? item.label : ''}
              >
                <div className={`p-1 rounded-lg transition-all duration-200 ${
                  collapsed ? '' : 'group-hover:scale-110'
                }`}>
                  <Icon className={`w-5 h-5 flex-shrink-0 ${item.color}`} />
                </div>
                {!collapsed && (
                  <span className="font-medium text-sm">{item.label}</span>
                )}
              </NavLink>
            )
          })}
        </div>
      </nav>
      
      {/* Footer */}
      <div className="p-3 border-t border-gray-100">
        {/* Configurações */}
        <div className="space-y-1">
          <NavLink
            to="/configuracoes/sistema"
            className={({ isActive }) => `
              flex items-center ${collapsed ? 'justify-center' : 'gap-3'} 
              px-3 py-2.5 rounded-xl transition-all duration-200
              ${isActive 
                ? 'bg-gradient-to-r from-sky-50 to-indigo-50 text-sky-700' 
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }
            `}
            title={collapsed ? 'Configurações' : ''}
          >
            <Settings className="w-5 h-5 flex-shrink-0 text-gray-500" />
            {!collapsed && <span className="font-medium text-sm">Configurações</span>}
          </NavLink>
          
          {/* Botão Ajuda */}
          <NavLink
            to="/ajuda"
            className={({ isActive }) => `
              flex items-center ${collapsed ? 'justify-center' : 'gap-3'} 
              px-3 py-2.5 rounded-xl transition-all duration-200
              ${isActive 
                ? 'bg-gradient-to-r from-sky-50 to-indigo-50 text-sky-700' 
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }
            `}
            title={collapsed ? 'Ajuda' : ''}
          >
            <HelpCircle className="w-5 h-5 flex-shrink-0 text-gray-500" />
            {!collapsed && <span className="font-medium text-sm">Ajuda</span>}
          </NavLink>
        </div>
        
        {/* Botão Recolher/Expandir */}
        <button
          onClick={toggleSidebar}
          className={`mt-4 w-full flex items-center ${collapsed ? 'justify-center' : 'justify-between'} 
            px-3 py-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-xl transition-all duration-200 group`}
          title={collapsed ? 'Expandir' : 'Recolher'}
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4 group-hover:scale-110 transition" />
          ) : (
            <>
              <span className="text-sm">Recolher menu</span>
              <ChevronLeft className="w-4 h-4 group-hover:scale-110 transition" />
            </>
          )}
        </button>
        
        {/* Versão do Sistema */}
        {!collapsed && (
          <div className="mt-4 pt-3 text-center">
            <p className="text-xs text-gray-400">
              Versão 3.0.0
            </p>
            <p className="text-xs text-gray-400 mt-0.5">
              © 2024 MedSync
            </p>
          </div>
        )}
        {collapsed && (
          <div className="mt-4 pt-3 text-center">
            <p className="text-[10px] text-gray-400">
              v3.0
            </p>
          </div>
        )}
      </div>
    </aside>
  )
}
