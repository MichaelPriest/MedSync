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
  HelpCircle
} from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import NotificationDropdown from '../notificacoes/NotificationDropdown'

export default function SaasHeader() {
  const navigate = useNavigate()
  const { profile, logout } = useAuth()
  const { tenantAtual } = useTenant()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [avatarError, setAvatarError] = useState(false)
  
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
    <header className="bg-white border-b px-4 lg:px-6 py-3 sticky top-0 z-40">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg lg:text-xl font-semibold text-gray-800">
            Painel do Gestor
          </h1>
          <p className="text-sm text-gray-600">
            Gerencie empresas, assinaturas e faturamento
          </p>
        </div>
        
        <div className="flex items-center space-x-2 lg:space-x-4">
          <NotificationDropdown />
          
          {/* Menu do Usuário */}
          <div className="relative" ref={userMenuRef}>
            <button 
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center space-x-2 lg:space-x-3 p-1.5 lg:p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                {showAvatar ? (
                  <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" onError={() => setAvatarError(true)} />
                ) : (
                  <span className="text-white font-medium text-sm">{getUserInitials()}</span>
                )}
              </div>
              <div className="hidden lg:block text-left">
                <p className="text-sm font-medium text-gray-900 truncate max-w-[120px]">
                  {getUserFirstName()}
                </p>
                <p className="text-xs text-gray-500">Gestor do Sistema</p>
              </div>
              <ChevronDown className={`w-4 h-4 text-gray-600 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
            </button>
            
            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-lg border py-1 z-50">
                <div className="px-4 py-3 border-b">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center overflow-hidden">
                      {showAvatar ? (
                        <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-white font-medium">{getUserInitials()}</span>
                      )}
                    </div>
                    <div>
                      <p className="font-medium text-sm">{profile?.nome_completo || 'Gestor'}</p>
                      <p className="text-xs text-gray-500">{profile?.email}</p>
                    </div>
                  </div>
                  <div className="mt-2">
                    <span className="px-2 py-0.5 text-xs rounded-full bg-purple-100 text-purple-700">Gestor SaaS</span>
                  </div>
                </div>
                
                <button onClick={() => { navigate('/configuracoes/conta'); setShowUserMenu(false) }} className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3">
                  <User className="w-4 h-4 text-gray-500" /> Meu Perfil
                </button>
                
                <button onClick={() => { navigate('/configuracoes/conta'); setShowUserMenu(false) }} className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3">
                  <Settings className="w-4 h-4 text-gray-500" /> Configurações
                </button>

                <button onClick={() => { navigate('/ajuda'); setShowUserMenu(false) }} className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3">
                  <HelpCircle className="w-4 h-4 text-gray-500" /> Central de Ajuda
                </button>
                
                <hr className="my-1" />
                
                <button onClick={handleLogout} className="w-full px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-3">
                  <LogOut className="w-4 h-4 text-red-500" /> Sair
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
