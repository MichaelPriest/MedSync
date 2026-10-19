import { Outlet, Navigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useTenant } from '../contexts/TenantContext'
import { 
  Building2, ChevronRight, Home, CreditCard, 
  LogOut, Menu, X, User, ArrowLeft,
  Sparkles, Crown, Shield, HelpCircle, Bell
} from 'lucide-react'
import { useState, useRef, useEffect } from 'react'

export default function PlansLayout() {
  const { user, profile, loading, logout } = useAuth()
  const { tenantAtual } = useTenant()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const userMenuRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setUserMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Carregando...</p>
        </div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  const handleLogout = async () => {
    await logout()
  }

  const getUserInitials = () => {
    if (!profile?.nome_completo) return 'U'
    const parts = profile.nome_completo.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return parts[0][0]?.toUpperCase() || 'U'
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      {/* Header */}
      <header className="bg-white/95 backdrop-blur-md border-b border-gray-100 sticky top-0 z-40 shadow-sm">
        <div className="px-4 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            {/* Lado esquerdo */}
            <div className="flex items-center gap-4">
              <Link to="/dashboard" className="flex items-center gap-2 group">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/20 transition-transform group-hover:scale-105">
                  <Building2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <span className="font-bold text-xl bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
                    ConciliaSaaS
                  </span>
                  <p className="text-xs text-gray-500 hidden lg:block">Plataforma de Conciliação</p>
                </div>
              </Link>
              
              {/* Breadcrumb Desktop */}
              <div className="hidden md:flex items-center gap-2 text-sm ml-4">
                <Link to="/dashboard" className="text-gray-500 hover:text-gray-700 transition-colors flex items-center gap-1">
                  <Home className="w-3 h-3" />
                  Dashboard
                </Link>
                <ChevronRight className="w-4 h-4 text-gray-400" />
                <span className="text-gray-900 font-semibold flex items-center gap-1">
                  <Crown className="w-4 h-4 text-amber-500" />
                  Planos e Preços
                </span>
              </div>
            </div>

            {/* Lado direito */}
            <div className="flex items-center gap-3">
              {/* Badge de Plano */}
              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-amber-50 to-orange-50 rounded-full border border-amber-200">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span className="text-sm font-medium text-amber-700">
                  Comparar Planos
                </span>
              </div>

              {/* Tenant Info */}
              {tenantAtual && (
                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-xl border border-gray-200">
                  <Building2 className="w-4 h-4 text-gray-600" />
                  <span className="text-sm font-medium text-gray-700 truncate max-w-[150px]">
                    {tenantAtual.nome_fantasia || tenantAtual.nome}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    tenantAtual.plano === 'pro' 
                      ? 'bg-gradient-to-r from-purple-100 to-purple-200 text-purple-700' 
                      : tenantAtual.plano === 'enterprise'
                      ? 'bg-gradient-to-r from-amber-100 to-amber-200 text-amber-700'
                      : 'bg-gradient-to-r from-blue-100 to-blue-200 text-blue-700'
                  }`}>
                    {tenantAtual.plano?.toUpperCase() || 'GRATUITO'}
                  </span>
                </div>
              )}

              {/* User Menu */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 p-1.5 hover:bg-gray-100 rounded-xl transition-all duration-200 border border-transparent hover:border-gray-200"
                >
                  <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-md">
                    <span className="text-white font-semibold text-sm">{getUserInitials()}</span>
                  </div>
                  <div className="hidden lg:block text-left">
                    <p className="text-sm font-semibold text-gray-900">
                      {profile?.nome_completo?.split(' ')[0] || 'Usuário'}
                    </p>
                    <p className="text-xs text-gray-500 flex items-center gap-1">
                      <Shield className="w-3 h-3" />
                      {profile?.role === 'admin_grupo' ? 'Admin' : 'Usuário'}
                    </p>
                  </div>
                </button>

                {userMenuOpen && (
                  <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 animate-in fade-in slide-in-from-top-2 duration-200">
                    {/* Header do Usuário */}
                    <div className="px-4 py-4 border-b border-gray-100">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-md">
                          <span className="text-white font-semibold text-base">{getUserInitials()}</span>
                        </div>
                        <div className="flex-1">
                          <p className="font-semibold text-gray-900">{profile?.nome_completo || 'Usuário'}</p>
                          <p className="text-xs text-gray-500 truncate">{profile?.email}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 mt-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded-lg ${
                          tenantAtual?.plano === 'pro' 
                            ? 'bg-purple-100 text-purple-700'
                            : tenantAtual?.plano === 'enterprise'
                            ? 'bg-amber-100 text-amber-700'
                            : 'bg-blue-100 text-blue-700'
                        }`}>
                          <Crown className="w-3 h-3" />
                          {tenantAtual?.plano?.toUpperCase() || 'GRÁTIS'}
                        </span>
                        <span className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-lg bg-gray-100 text-gray-600">
                          <Shield className="w-3 h-3" />
                          {profile?.role === 'admin_grupo' ? 'Admin Grupo' : 'Usuário'}
                        </span>
                      </div>
                    </div>
                    
                    {/* Menu Items */}
                    <div className="py-2">
                      <Link 
                        to="/dashboard" 
                        className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 transition-colors flex items-center gap-3 group"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                          <Home className="w-4 h-4 text-gray-500 group-hover:text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-700">Dashboard</p>
                          <p className="text-xs text-gray-400">Visão geral do sistema</p>
                        </div>
                      </Link>
                      
                      <Link 
                        to="/configuracoes/conta" 
                        className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 transition-colors flex items-center gap-3 group"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                          <User className="w-4 h-4 text-gray-500 group-hover:text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-700">Meu Perfil</p>
                          <p className="text-xs text-gray-400">Gerencie suas informações</p>
                        </div>
                      </Link>

                      <Link 
                        to="/selecionar-tenant" 
                        className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 transition-colors flex items-center gap-3 group"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                          <Building2 className="w-4 h-4 text-gray-500 group-hover:text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-700">Trocar Empresa</p>
                          <p className="text-xs text-gray-400">Alterar contexto atual</p>
                        </div>
                      </Link>

                      <Link 
                        to="/ajuda" 
                        className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 transition-colors flex items-center gap-3 group"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                          <HelpCircle className="w-4 h-4 text-gray-500 group-hover:text-blue-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-700">Ajuda</p>
                          <p className="text-xs text-gray-400">Suporte e documentação</p>
                        </div>
                      </Link>
                    </div>
                    
                    {/* Logout */}
                    <div className="border-t border-gray-100 pt-2 pb-2 px-2">
                      <button 
                        onClick={handleLogout}
                        className="w-full px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 rounded-xl transition-colors flex items-center gap-3 group"
                      >
                        <div className="w-8 h-8 rounded-lg bg-red-50 flex items-center justify-center group-hover:bg-red-100 transition-colors">
                          <LogOut className="w-4 h-4 text-red-500" />
                        </div>
                        <div>
                          <p className="font-medium">Sair do sistema</p>
                          <p className="text-xs text-red-400">Finalizar sessão atual</p>
                        </div>
                      </button>
                    </div>

                    {/* Versão */}
                    <div className="px-4 pt-3 pb-2 border-t border-gray-100 mt-1">
                      <p className="text-xs text-gray-400 text-center">
                        ConciliaSaaS v2.0.0
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Mobile Menu Button */}
              <button 
                className="md:hidden p-2 hover:bg-gray-100 rounded-xl transition-all duration-200"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                {mobileMenuOpen ? <X className="w-5 h-5 text-gray-600" /> : <Menu className="w-5 h-5 text-gray-600" />}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <>
          <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setMobileMenuOpen(false)} />
          <div className="fixed top-0 left-0 bottom-0 w-72 bg-white z-50 shadow-2xl animate-in slide-in-from-left duration-300">
            <div className="p-4 border-b">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-white" />
                  </div>
                  <span className="font-bold text-lg">ConciliaSaaS</span>
                </div>
                <button onClick={() => setMobileMenuOpen(false)} className="p-2 hover:bg-gray-100 rounded-lg">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="p-4">
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-xl mb-4">
                <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center">
                  <span className="text-white font-semibold">{getUserInitials()}</span>
                </div>
                <div>
                  <p className="font-medium text-sm">{profile?.nome_completo}</p>
                  <p className="text-xs text-gray-500">{profile?.email}</p>
                </div>
              </div>
              
              <div className="space-y-1">
                <Link to="/dashboard" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-100" onClick={() => setMobileMenuOpen(false)}>
                  <Home className="w-4 h-4" />
                  <span>Dashboard</span>
                </Link>
                <Link to="/planos" className="flex items-center gap-3 px-3 py-2 rounded-lg bg-blue-50 text-blue-700" onClick={() => setMobileMenuOpen(false)}>
                  <Crown className="w-4 h-4" />
                  <span className="font-medium">Planos</span>
                </Link>
                <Link to="/configuracoes/conta" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-100" onClick={() => setMobileMenuOpen(false)}>
                  <User className="w-4 h-4" />
                  <span>Perfil</span>
                </Link>
                <Link to="/selecionar-tenant" className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-100" onClick={() => setMobileMenuOpen(false)}>
                  <Building2 className="w-4 h-4" />
                  <span>Trocar Empresa</span>
                </Link>
              </div>
              
              <div className="border-t my-4 pt-4">
                <button onClick={handleLogout} className="flex items-center gap-3 px-3 py-2 rounded-lg text-red-600 hover:bg-red-50 w-full">
                  <LogOut className="w-4 h-4" />
                  <span>Sair</span>
                </button>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Main Content */}
      <main className="container mx-auto px-4 lg:px-8 py-8 lg:py-12 max-w-7xl">
        <Outlet />
      </main>
    </div>
  )
}
