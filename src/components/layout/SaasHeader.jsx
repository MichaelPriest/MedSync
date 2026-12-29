import BackButton from './BackButton'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import {
  ChevronDown,
  LogOut,
  Settings,
  User,
  Building2,
  Shield,
  Crown,
  HelpCircle,
  Menu,
  Zap
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import NotificationDropdown from '../notificacoes/NotificationDropdown'

export default function SaasHeader({ onMenuClick }) {
  const navigate = useNavigate()
  const { profile, logout, isPlatformAdmin } = useAuth()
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

  const getUserFirstName = () => profile?.nome_completo?.split(' ')?.[0] || 'Usuário'
  const getUserInitials = () => {
    const parts = String(profile?.nome_completo || 'Usuário').trim().split(/\s+/)
    return parts.length > 1
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : parts[0]?.[0]?.toUpperCase() || 'U'
  }

  const showAvatar = profile?.avatar_url && !avatarError
  const title = isPlatformAdmin ? 'Painel do Gestor' : 'Configurações da Conta'
  const subtitle = isPlatformAdmin
    ? 'Gerencie empresas, assinaturas, faturamento e planos da plataforma'
    : 'Gerencie as preferências da sua organização'

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-gray-100 shadow-sm">
      <div className="px-4 lg:px-8 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <BackButton home={isPlatformAdmin ? "/dashboard-saas" : "/dashboard"} />
            {onMenuClick && (
              <button
                type="button"
                onClick={onMenuClick}
                className="lg:hidden p-2 hover:bg-gray-100 rounded-xl transition"
                aria-label="Menu"
              >
                <Menu className="w-5 h-5 text-gray-600" />
              </button>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-xl lg:text-2xl font-bold text-gray-900 truncate">{title}</h1>
                {isPlatformAdmin && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-amber-100 text-amber-700 rounded-full">
                    <Zap className="w-3 h-3" />
                    SaaS
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-500 mt-0.5 truncate">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 lg:gap-4">
            {tenantAtual && (
              <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 bg-gray-50 rounded-full border border-gray-200">
                <Building2 className="w-4 h-4 text-gray-500" />
                <span className="text-sm text-gray-600 truncate max-w-[180px]">
                  {tenantAtual.nome_fantasia || tenantAtual.nome}
                </span>
              </div>
            )}

            <NotificationDropdown />

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setShowUserMenu((value) => !value)}
                className="flex items-center gap-2 lg:gap-3 p-1.5 lg:p-2 hover:bg-gray-100 rounded-xl transition border border-transparent hover:border-gray-200"
              >
                <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center overflow-hidden shadow-md">
                  {showAvatar ? (
                    <img
                      src={profile.avatar_url}
                      alt="Avatar"
                      className="w-full h-full object-cover"
                      onError={() => setAvatarError(true)}
                    />
                  ) : (
                    <span className="text-white font-semibold text-sm">{getUserInitials()}</span>
                  )}
                </div>
                <div className="hidden lg:block text-left">
                  <p className="text-sm font-semibold text-gray-900 truncate max-w-[150px]">{getUserFirstName()}</p>
                  <p className="text-xs text-gray-500 flex items-center gap-1">
                    {isPlatformAdmin ? <Crown className="w-3 h-3 text-amber-500" /> : <Shield className="w-3 h-3" />}
                    {isPlatformAdmin ? 'Platform Admin' : (profile?.role === 'admin_grupo' ? 'Administrador' : 'Usuário')}
                  </p>
                </div>
                <ChevronDown className={`hidden lg:block w-4 h-4 text-gray-500 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-3 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50">
                  <div className="px-4 py-4 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center overflow-hidden shadow-md">
                        {showAvatar ? (
                          <img src={profile.avatar_url} alt="Avatar" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-white font-semibold">{getUserInitials()}</span>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-gray-900 truncate">{profile?.nome_completo || 'Usuário'}</p>
                        <p className="text-xs text-gray-500 truncate">{profile?.email}</p>
                      </div>
                    </div>
                    <span className={`mt-3 inline-flex items-center gap-1 px-2 py-1 text-xs rounded-lg ${isPlatformAdmin ? 'bg-purple-100 text-purple-700' : 'bg-sky-100 text-sky-700'}`}>
                      {isPlatformAdmin ? <Crown className="w-3 h-3" /> : <Shield className="w-3 h-3" />}
                      {isPlatformAdmin ? 'Administração global MedSync' : 'Administração do tenant'}
                    </span>
                  </div>

                  <div className="py-2">
                    <button
                      type="button"
                      onClick={() => { navigate('/configuracoes/conta'); setShowUserMenu(false) }}
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                    >
                      <User className="w-4 h-4 text-gray-500" />
                      Minha conta
                    </button>
                    <button
                      type="button"
                      onClick={() => { navigate(isPlatformAdmin ? '/dashboard-saas' : '/dashboard'); setShowUserMenu(false) }}
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                    >
                      <Settings className="w-4 h-4 text-gray-500" />
                      {isPlatformAdmin ? 'Painel SaaS' : 'Voltar ao sistema'}
                    </button>
                    {isPlatformAdmin && <button type="button" className="w-full px-4 py-3 text-left text-sm hover:bg-sky-50"
                      onClick={() => { setShowUserMenu(false); navigate('/saas/vinculos') }}>Vínculos de empresas</button>}
                    <button
                      type="button"
                      onClick={() => { navigate('/ajuda'); setShowUserMenu(false) }}
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                    >
                      <HelpCircle className="w-4 h-4 text-gray-500" />
                      Central de Ajuda
                    </button>
                  </div>

                  <hr className="border-gray-100" />
                  <div className="px-2 pt-2">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 rounded-xl flex items-center gap-3"
                    >
                      <LogOut className="w-4 h-4" />
                      Sair do sistema
                    </button>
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