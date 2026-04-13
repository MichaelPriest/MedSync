import { Outlet, Navigate, Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { useTenant } from '../contexts/TenantContext'
import { 
  Building2, ChevronRight, Home, CreditCard, 
  LogOut, Menu, X, User, ArrowLeft
} from 'lucide-react'
import { useState } from 'react'

export default function PlansLayout() {
  const { user, profile, loading, logout } = useAuth()
  const { tenantAtual } = useTenant()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)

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

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b sticky top-0 z-40">
        <div className="px-4 lg:px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <Link to="/dashboard" className="flex items-center gap-2">
                <div className="w-8 h-8 bg-gradient-to-br from-blue-600 to-blue-700 rounded-lg flex items-center justify-center">
                  <Building2 className="w-5 h-5 text-white" />
                </div>
                <span className="font-bold text-lg text-gray-900">ConciliaSaaS</span>
              </Link>
              
              <div className="hidden md:flex items-center gap-2 text-sm">
                <Link to="/dashboard" className="text-gray-500 hover:text-gray-700">
                  Dashboard
                </Link>
                <ChevronRight className="w-4 h-4 text-gray-400" />
                <span className="text-gray-900 font-medium">Planos e Preços</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Tenant Info */}
              {tenantAtual && (
                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 bg-gray-100 rounded-lg">
                  <Building2 className="w-4 h-4 text-gray-600" />
                  <span className="text-sm font-medium">{tenantAtual.nome}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    tenantAtual.plano === 'pro' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'
                  }`}>
                    {tenantAtual.plano?.toUpperCase()}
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
                      {profile?.nome_completo?.charAt(0) || 'U'}
                    </span>
                  </div>
                </button>

                {userMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setUserMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border z-40">
                      <div className="p-3 border-b">
                        <p className="font-medium">{profile?.nome_completo}</p>
                        <p className="text-sm text-gray-500">{profile?.email}</p>
                      </div>
                      <div className="py-1">
                        <Link 
                          to="/configuracoes/conta" 
                          className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50"
                          onClick={() => setUserMenuOpen(false)}
                        >
                          <User className="w-4 h-4" />
                          Meu Perfil
                        </Link>
                        <Link 
                          to="/selecionar-tenant" 
                          className="flex items-center gap-3 px-4 py-2 text-sm hover:bg-gray-50"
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

      {/* Main Content */}
      <main>
        <Outlet />
      </main>
    </div>
  )
}