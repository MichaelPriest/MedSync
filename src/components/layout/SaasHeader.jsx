import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { 
  Bell, 
  ChevronDown, 
  LogOut, 
  Settings, 
  User,
  Building2,
  Shield,
  Crown,
  HelpCircle,
  Sparkles,
  Menu,
  Zap
} from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import NotificationDropdown from '../notificacoes/NotificationDropdown'

export default function SaasHeader({ onMenuClick, sidebarCollapsed }) {
  const navigate = useNavigate()
  const { profile, logout } = useAuth()
  const { tenantAtual } = useTenant()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [avatarError, setAvatarError] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  
  const userMenuRef = useRef(null)

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 10)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const getUserFirstName = () => {
    if (!profile?.nome_completo) return 'Gestor'
    const parts = profile.nome_completo.split(' ')
    return parts[0] || 'Gestor'
  }

  const getUserInitials = () => {
    if (!profile?.nome_completo) return 'G'
    const parts = profile.nome_completo.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return parts[0][0]?.toUpperCase() || 'G'
  }

  const showAvatar = profile?.avatar_url && !avatarError

  return (
    <header className={`sticky top-0 z-40 transition-all duration-300 ${
      scrolled 
        ? 'bg-white/95 backdrop-blur-md shadow-lg border-b border-gray-100' 
        : 'bg-white border-b border-gray-100'
    }`}>
      <div className="px-4 lg:px-8 py-4">
        <div className="flex items-center justify-between">
          {/* Lado esquerdo - Botão Menu e Título */}
          <div className="flex items-center gap-4">
            {/* Botão Menu Mobile/Desktop */}
            <button
              onClick={onMenuClick}
              className="lg:hidden p-2 hover:bg-gray-100 rounded-xl transition-all duration-200"
              aria-label="Menu"
            >
              <Menu className="w-5 h-5 text-gray-600" />
            </button>
            
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl lg:text-2xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
                  Painel do Gestor
                </h1>
                <span className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-700 rounded-full">
                  <Zap className="w-3 h-3" />
                  SaaS
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-0.5">
                Gerencie empresas, assinaturas e faturamento
              </p>
            </div>
          </div>
          
          {/* Lado direito - Ações */}
          <div className="flex items-center gap-2 lg:gap-4">
            {/* Badge de Plano (Desktop) */}
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-full border border-blue-100">
              <Crown className="w-4 h-4 text-amber-500" />
              <span className="text-sm font-medium text-gray-700">Plano Pro</span>
            </div>
            
            {/* Tenant Atual (Desktop) */}
            {tenantAtual && (
              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-full border border-gray-200">
                <Building2 className="w-4 h-4 text-gray-500" />
                <span className="text-sm text-gray-600 truncate max-w-[150px]">
                  {tenantAtual.nome_fantasia || tenantAtual.nome}
                </span>
              </div>
            )}
            
            {/* Notificações */}
            <NotificationDropdown />
            
            {/* Menu do Usuário */}
            <div className="relative" ref={userMenuRef}>
              <button 
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="flex items-center gap-2 lg:gap-3 p-1.5 lg:p-2 hover:bg-gray-100 rounded-xl transition-all duration-200 border border-transparent hover:border-gray-200"
              >
                <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0 shadow-md">
                  {showAvatar ? (
                    <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" onError={() => setAvatarError(true)} />
                  ) : (
                    <span className="text-white font-semibold text-sm">{getUserInitials()}</span>
                  )}
                </div>
                <div className="hidden lg:block text-left">
                  <p className="text-sm font-semibold text-gray-900 truncate max-w-[150px]">
                    {getUserFirstName()}
                  </p>
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    <Shield className="w-3 h-3" />
                    Gestor do Sistema
                  </p>
                </div>
                <ChevronDown className={`hidden lg:block w-4 h-4 text-gray-500 transition-transform duration-200 ${showUserMenu ? 'rotate-180' : ''}`} />
              </button>
              
              {/* Dropdown Menu */}
              {showUserMenu && (
                <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 animate-in fade-in slide-in-from-top-2 duration-200">
                  {/* Header do Usuário */}
                  <div className="px-4 py-4 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center overflow-hidden shadow-md">
                        {showAvatar ? (
                          <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-white font-semibold text-base">{getUserInitials()}</span>
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="font-semibold text-gray-900">{profile?.nome_completo || 'Gestor'}</p>
                        <p className="text-xs text-gray-500 truncate">{profile?.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 mt-3">
                      <span className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-lg bg-purple-100 text-purple-700">
                        <Crown className="w-3 h-3" />
                        Admin SaaS
                      </span>
                      <span className="inline-flex items-center gap-1 px-2 py-1 text-xs rounded-lg bg-green-100 text-green-700">
                        <Sparkles className="w-3 h-3" />
                        Pro
                      </span>
                    </div>
                  </div>
                  
                  {/* Menu Items */}
                  <div className="py-2">
                    <button 
                      onClick={() => { navigate('/configuracoes/conta'); setShowUserMenu(false) }} 
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 transition-colors flex items-center gap-3 group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                        <User className="w-4 h-4 text-gray-500 group-hover:text-blue-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-700">Meu Perfil</p>
                        <p className="text-xs text-gray-400">Gerencie suas informações</p>
                      </div>
                    </button>
                    
                    <button 
                      onClick={() => { navigate('/configuracoes/conta'); setShowUserMenu(false) }} 
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 transition-colors flex items-center gap-3 group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                        <Settings className="w-4 h-4 text-gray-500 group-hover:text-blue-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-700">Configurações</p>
                        <p className="text-xs text-gray-400">Preferências do sistema</p>
                      </div>
                    </button>

                    <button 
                      onClick={() => { navigate('/ajuda'); setShowUserMenu(false) }} 
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 transition-colors flex items-center gap-3 group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center group-hover:bg-blue-50 transition-colors">
                        <HelpCircle className="w-4 h-4 text-gray-500 group-hover:text-blue-600" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-700">Central de Ajuda</p>
                        <p className="text-xs text-gray-400">Tutoriais e suporte</p>
                      </div>
                    </button>
                  </div>
                  
                  <hr className="my-1 border-gray-100" />
                  
                  {/* Logout */}
                  <div className="px-2 pb-2 pt-1">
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
                      MedSync SaaS v2.0.0
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
