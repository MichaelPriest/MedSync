import { NavLink } from 'react-router-dom'
import { 
  LayoutDashboard, 
  Building2, 
  FileText, 
  BarChart3,
  Settings,
  CreditCard,
  Receipt,
  Wallet,
  Layers,
  ListChecks,
  FileSpreadsheet,
  UserRound,
  ChevronLeft,
  ChevronRight,
  Stethoscope,
  HelpCircle,
  Bell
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

  // Menu do sistema (para clientes)
  const menuItems = [
    { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/atendimento', label: 'Atendimento', icon: Stethoscope },
    { href: '/pacientes', label: 'Pacientes', icon: UserRound },
    { href: '/cadastro-hospitalar', label: 'Cadastro', icon: Building2 },
    { href: '/faturamento-tiss', label: 'Faturamento TISS', icon: Receipt },
    { href: '/lotes-tiss', label: 'Lotes TISS', icon: Layers },
    { href: '/relacao-contas', label: 'Relação de Contas', icon: FileSpreadsheet },
    { href: '/baixa-contas', label: 'Baixa de Contas', icon: ListChecks },
    { href: '/financeiro', label: 'Financeiro', icon: Wallet },
    { href: '/conciliacao', label: 'Conciliações', icon: FileText },    
    { href: '/unidades', label: 'Unidades', icon: Building2 },
    { href: '/convenios', label: 'Convênios', icon: CreditCard },
    { href: '/relatorios', label: 'Relatórios', icon: BarChart3 },
    { href: '/notificacoes', label: 'Notificações', icon: Bell },
  ]

  return (
    <aside className={`bg-white border-r flex flex-col transition-all duration-300 ${
      collapsed ? 'w-20' : 'w-64'
    }`}>
      {/* Logo */}
      <div className={`p-4 border-b ${collapsed ? 'px-2' : 'px-4'}`}>
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'space-x-3'}`}>
          {tenantLogo && !logoError ? (
            <img 
              src={tenantLogo} 
              alt={tenantAtual?.nome || 'Logo'} 
              className={`object-contain rounded-lg ${collapsed ? 'w-10 h-10' : 'w-10 h-10'}`}
              onError={() => setLogoError(true)}
            />
          ) : (
            <div className="w-10 h-10 bg-gradient-to-br from-blue-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-md">
              <Stethoscope className="w-6 h-6 text-white" />
            </div>
          )}
          {!collapsed && (
            <div>
              <span className="font-bold text-lg text-blue-600">MedSync</span>
              {tenantAtual?.plano && (
                <span className="block text-xs text-gray-500">
                  {tenantAtual.plano.toUpperCase()}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
      
      {/* Menu */}
      <nav className="flex-1 px-3 py-4 overflow-y-auto">
        {menuItems.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.href}
              to={item.href}
              className={({ isActive }) => `
                flex items-center ${collapsed ? 'justify-center' : 'space-x-3'} 
                px-3 py-2.5 rounded-lg mb-1 transition-all duration-200
                ${isActive 
                  ? 'bg-blue-50 text-blue-700 shadow-sm' 
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                }
              `}
              title={collapsed ? item.label : ''}
            >
              <Icon className="w-5 h-5 flex-shrink-0" />
              {!collapsed && <span className="font-medium">{item.label}</span>}
            </NavLink>
          )
        })}
      </nav>
      
      {/* Footer */}
      <div className="p-3 border-t">
        <NavLink
          to="/configuracoes/sistema"
          className={({ isActive }) => `
            flex items-center ${collapsed ? 'justify-center' : 'space-x-3'} 
            px-3 py-2.5 rounded-lg transition-all duration-200 mb-2
            ${isActive 
              ? 'bg-blue-50 text-blue-700' 
              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            }
          `}
          title={collapsed ? 'Configurações' : ''}
        >
          <Settings className="w-5 h-5 flex-shrink-0" />
          {!collapsed && <span className="font-medium">Configurações</span>}
        </NavLink>
        
        <button
          onClick={toggleSidebar}
          className={`mt-2 w-full flex items-center ${collapsed ? 'justify-center' : 'justify-end'} 
            px-3 py-2 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-lg transition`}
          title={collapsed ? 'Expandir' : 'Recolher'}
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <>
              <ChevronLeft className="w-4 h-4" />
              <span className="ml-2 text-sm">Recolher</span>
            </>
          )}
        </button>
      </div>
    </aside>
  )
}
