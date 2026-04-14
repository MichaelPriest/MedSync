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
  Shield
} from 'lucide-react'
import { useState, useEffect } from 'react'

export default function SaasSidebar() {
  const [collapsed, setCollapsed] = useState(false)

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
    { href: '/dashboard-saas', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/tenants', label: 'Empresas', icon: Building2 },
    { href: '/assinaturas', label: 'Assinaturas', icon: CreditCard },
    { href: '/faturamento', label: 'Faturamento', icon: TrendingUp },
    { href: '/planos', label: 'Planos', icon: Crown },
    { href: '/configuracoes/conta', label: 'Configurações', icon: Settings },
  ]

  return (
    <aside className={`bg-gradient-to-b from-gray-900 to-gray-800 text-white flex flex-col transition-all duration-300 ${
      collapsed ? 'w-20' : 'w-64'
    }`}>
      {/* Logo */}
      <div className={`p-4 border-b border-gray-700 ${collapsed ? 'px-2' : 'px-4'}`}>
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'space-x-3'}`}>
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg">
            <Shield className="w-6 h-6 text-white" />
          </div>
          {!collapsed && (
            <div>
              <span className="font-bold text-lg">MedSync</span>
              <span className="block text-xs text-gray-400">SaaS Admin</span>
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
                  ? 'bg-blue-600 text-white shadow-sm' 
                  : 'text-gray-300 hover:bg-gray-700 hover:text-white'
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
      <div className="p-3 border-t border-gray-700">
        <button
          onClick={toggleSidebar}
          className={`w-full flex items-center ${collapsed ? 'justify-center' : 'justify-end'} 
            px-3 py-2 text-gray-400 hover:text-white hover:bg-gray-700 rounded-lg transition`}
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