import { Outlet, Navigate, Link, useLocation } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useTenant } from '../contexts/TenantContext'
import { 
  Building2, ChevronRight, Home, Settings, CreditCard, 
  Users, Bell, Shield, LogOut, Menu, X, User, 
  FileText, TrendingUp, LayoutDashboard, Crown
} from 'lucide-react'
import { useState } from 'react'

export default function SaasLayout() {
  const { user, profile, loading, logout } = useAuth()
  const { tenantAtual } = useTenant()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const handleLogout = async () => {
    await logout()
  }

  // Função para obter o título da página baseado na rota
  const getPageTitle = () => {
    const path = location.pathname
    
    if (path === '/planos') return 'Planos e Preços'
    if (path === '/faturamento') return 'Faturamento'
    if (path === '/assinaturas') return 'Assinaturas'
    if (path === '/tenants') return 'Empresas (Tenants)'
    if (path === '/configuracoes/conta') return 'Configurações da Conta'
    if (path === '/selecionar-tenant') return 'Selecionar Empresa'
    if (path === '/dashboard-saas') return 'Dashboard SaaS'
    
    return 'SaaS Management'
  }

  // Menu items para o SaaS
  const menuItems = [
    { href: '/dashboard-saas', label: 'Dashboard', icon: LayoutDashboard },
    { href: '/planos', label: 'Planos', icon: Crown },
    { href: '/assinaturas', label: 'Assinaturas', icon: FileText },
    { href: '/faturamento', label: 'Faturamento', icon: TrendingUp },
    { href: '/tenants', label: 'Empresas', icon: Building2 },
    { href: '/configuracoes/conta', label: 'Configurações', icon: Settings },
  ]

  // Verifica se a rota atual está ativa
  const isActive = (href) => {
    if (href.includes('?')) {
      const basePath = href.split('?')[0]
      return location.pathname === basePath
    }
    return location.pathname === href
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-40 shadow-sm">
        <div className="px-4 lg:px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to="/dashboard" className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-white" />
                </div>
                <span className="font-bold text-lg text-gray-900 hidden sm:inline">ConciliaSaaS</span>
              </Link>
              
              <div className="hidden md:flex items-center gap-2 text-sm">
                <Link to="/dashboard" className="text-gray-500 hover:text-gray-700 transition">
                  Dashboard
                </Link>
                <ChevronRight className="w-4 h-4 text-gray-400" />
                <span className="text-gray-900 font-medium">{getPageTitle()}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Tenant Info */}
              {tenantAtual && (
                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-lg">
                  <Building2 className="w-4 h-4 text-gray-600" />
                  <span className="text-sm font-medium max-w-[150px] truncate">{tenantAtual.nome}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    tenantAtual.plano === 'pro' ? 'bg-purple-100 text-purple-700' : 
                    tenantAtual.plano === 'enterprise' ? 'bg-indigo-100 text-indigo-700' :
                    tenantAtual.plano === 'basic' ? 'bg-blue-100 text-blue-700' :
                    'bg-gray-100 text-gray-700'
                  }`}>
                    {tenantAtual.plano?.toUpperCase() || 'TRIAL'}
                  </span>
                </div>
              )}

              {/* User Menu */}
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 p-1.5 hover:bg-gray-100 rounded-lg transition"
                >
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center">
                    <span className="text-white font-medium text-sm">
                      {profile?.nome_completo?.charAt(0)?.toUpperCase() || user?.email?.charAt(0)?.toUpperCase() || 'U'}
                    </span>
                  </div>
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setUserMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border z-40">
                      <div className="p-3 border-b">
                        <p className="font-medium text-gray-900">{profile?.nome_completo || user?.email}</p>
                        <p className="text-sm text-gray-500 truncate">{profile?.email || user?.email}</p>
                      </div>
                      <div className="py-1">
                        <Link 
                          to="/configuracoes/conta" 
                          className="flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          <User className="w-4 h-4" />
                          Meu Perfil
                        </Link>
                        <Link 
                          to="/selecionar-tenant" 
                          className="flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          <Building2 className="w-4 h-4" />
                          Trocar Empresa
                        </Link>
                      </div>
                      <div className="border-t py-1">
                        <button 
                          onClick={handleLogout}
                          className="w-full flex items-center gap-3 px-4 py-2 text-sm text-red-600 hover:bg-red-50"
                        >
                          <LogOut className="w-4 h-4" />
                          Sair
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Mobile Menu Button */}
              <button 
                className="md:hidden p-2 hover:bg-gray-100 rounded-lg"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Sidebar - Desktop */}
        <aside className="hidden md:block w-64 bg-white border-r min-h-[calc(100vh-64px)] sticky top-[64px]">
          <nav className="p-4">
            <div className="space-y-1">
              {menuItems.map((item) => {
                const Icon = item.icon
                const active = isActive(item.href)
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${
                      active 
                        ? 'bg-blue-50 text-blue-700' 
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-sm font-medium">{item.label}</span>
                  </Link>
                )
              })}
            </div>

            {/* Informações do Plano */}
            {tenantAtual && (
              <div className="mt-8 pt-6 border-t">
                <div className="px-3 py-2 bg-gray-50 rounded-lg">
                  <p className="text-xs text-gray-500 mb-1">Plano Atual</p>
                  <p className="text-sm font-semibold text-gray-900">
                    {tenantAtual.plano?.toUpperCase() || 'TRIAL'}
                  </p>
                  <Link 
                    to="/planos" 
                    className="text-xs text-blue-600 hover:text-blue-700 mt-2 inline-block"
                  >
                    Fazer Upgrade →
                  </Link>
                </div>
              </div>
            )}
          </nav>
        </aside>

        {/* Main Content */}
        <main className="flex-1">
          {/* Page Header - Mobile */}
          <div className="md:hidden bg-white border-b px-4 py-3">
            <h1 className="text-lg font-bold text-gray-900">{getPageTitle()}</h1>
          </div>
          
          {/* Page Content */}
          <Outlet />
        </main>
      </div>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-50 bg-black/50" onClick={() => setMobileMenuOpen(false)}>
          <div className="absolute left-0 top-0 h-full w-64 bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b">
              <p className="font-medium text-gray-900">{tenantAtual?.nome || 'ConciliaSaaS'}</p>
              <p className="text-sm text-gray-500 mt-1">
                Plano: {tenantAtual?.plano?.toUpperCase() || 'TRIAL'}
              </p>
            </div>
            <nav className="p-4">
              {menuItems.map((item) => {
                const Icon = item.icon
                return (
                  <Link
                    key={item.href}
                    to={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-gray-700 hover:bg-gray-50"
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-sm">{item.label}</span>
                  </Link>
                )
              })}
              <div className="border-t mt-4 pt-4">
                <button
                  onClick={() => {
                    handleLogout()
                    setMobileMenuOpen(false)
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-red-600 hover:bg-red-50"
                >
                  <LogOut className="w-5 h-5" />
                  <span className="text-sm">Sair</span>
                </button>
              </div>
            </nav>
          </div>
        </div>
      )}
    </div>
  )
}