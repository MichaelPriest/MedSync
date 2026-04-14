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
  Check,
  Loader,
  Database,
  HelpCircle,
  LayoutDashboard,
  Crown
} from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import NotificationDropdown from '../notificacoes/NotificationDropdown'

export default function AppHeader() {
  const navigate = useNavigate()
  const { profile, logout } = useAuth()
  const { tenantAtual, unidades, unidadeAtual, setUnidadeAtual, loadingUnidades } = useTenant()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showUnidadeMenu, setShowUnidadeMenu] = useState(false)
  const [avatarError, setAvatarError] = useState(false)
  
  const userMenuRef = useRef(null)
  const unidadeMenuRef = useRef(null)

  // Fechar menus ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target)) {
        setShowUserMenu(false)
      }
      if (unidadeMenuRef.current && !unidadeMenuRef.current.contains(event.target)) {
        setShowUnidadeMenu(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Resetar erro do avatar quando o profile mudar
  useEffect(() => {
    setAvatarError(false)
  }, [profile?.avatar_url])

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  const handleSelectUnidade = (unidadeId) => {
    setUnidadeAtual(unidadeId)
    setShowUnidadeMenu(false)
    // Não recarregar a página, apenas atualizar o contexto
    window.location.reload()
  }

  const handleSelectTodasUnidades = () => {
    setUnidadeAtual(null)
    setShowUnidadeMenu(false)
    window.location.reload()
  }

  // Obter nome do usuário de forma segura
  const getUserFirstName = () => {
    if (!profile?.nome_completo) return 'Usuário'
    const parts = profile.nome_completo.split(' ')
    return parts[0] || 'Usuário'
  }

  // Obter iniciais para avatar
  const getUserInitials = () => {
    if (!profile?.nome_completo) return 'U'
    const parts = profile.nome_completo.split(' ')
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase()
    }
    return parts[0][0]?.toUpperCase() || 'U'
  }

  // Obter nome do tenant
  const getTenantName = () => {
    if (tenantAtual?.nome) return tenantAtual.nome
    if (profile?.tenants?.nome) return profile.tenants.nome
    return 'Carregando...'
  }

  // Obter plano
  const getTenantPlan = () => {
    if (tenantAtual?.plano) return tenantAtual.plano.toUpperCase()
    if (profile?.tenants?.plano) return profile.tenants.plano.toUpperCase()
    return 'TRIAL'
  }

  // Verificar se deve mostrar avatar ou iniciais
  const showAvatar = profile?.avatar_url && !avatarError

  // Verificar se é admin do sistema (gestor SaaS)
  const isSystemAdmin = profile?.role === 'admin_grupo' && tenantAtual?.plano === 'enterprise'
  
  // Verificar se é admin do tenant (cliente)
  const isTenantAdmin = profile?.role === 'admin_grupo'

  return (
    <header className="bg-white border-b px-4 lg:px-6 py-3 sticky top-0 z-40">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-lg lg:text-xl font-semibold text-gray-800">
            Bem-vindo, {getUserFirstName()}
          </h1>
          <p className="text-sm text-gray-600">
            {getTenantName()} • Plano {getTenantPlan()}
          </p>
        </div>
        
        <div className="flex items-center space-x-2 lg:space-x-4">
          {/* Seletor de Unidade - Apenas para clientes */}
          {!isSystemAdmin && unidades.length > 0 && (
            <div className="relative" ref={unidadeMenuRef}>
              <button
                onClick={() => setShowUnidadeMenu(!showUnidadeMenu)}
                className="flex items-center space-x-2 px-2 lg:px-3 py-2 border rounded-lg hover:bg-gray-50 transition"
                disabled={loadingUnidades}
              >
                <Building2 className="w-4 h-4 text-gray-600" />
                <span className="text-sm font-medium hidden sm:inline">
                  {loadingUnidades ? (
                    <span className="flex items-center gap-1">
                      <Loader className="w-3 h-3 animate-spin" />
                      <span className="hidden lg:inline">Carregando...</span>
                    </span>
                  ) : (
                    unidadeAtual?.nome || 'Todas as Unidades'
                  )}
                </span>
                <ChevronDown className={`w-4 h-4 text-gray-600 transition-transform ${showUnidadeMenu ? 'rotate-180' : ''}`} />
              </button>
              
              {showUnidadeMenu && unidades.length > 0 && (
                <div className="absolute right-0 mt-2 w-72 bg-white rounded-lg shadow-lg border py-1 z-50">
                  <div className="px-3 py-2 text-xs font-medium text-gray-500 uppercase border-b">
                    Selecione a Unidade
                  </div>
                  
                  <button
                    onClick={handleSelectTodasUnidades}
                    className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-2">
                      <Building2 className="w-4 h-4 text-gray-500" />
                      <span>Todas as Unidades</span>
                    </div>
                    {!unidadeAtual && (
                      <Check className="w-4 h-4 text-blue-600" />
                    )}
                  </button>
                  
                  <hr className="my-1" />
                  
                  <div className="max-h-64 overflow-y-auto">
                    {unidades.map((unidade) => (
                      <button
                        key={unidade.id}
                        onClick={() => handleSelectUnidade(unidade.id)}
                        className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center justify-between"
                      >
                        <div>
                          <p className="font-medium">{unidade.nome}</p>
                          <p className="text-xs text-gray-500">{unidade.cidade}/{unidade.uf}</p>
                        </div>
                        {unidadeAtual?.id === unidade.id && (
                          <Check className="w-4 h-4 text-blue-600" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Notificações */}
          <NotificationDropdown />
          
          {/* Menu do Usuário */}
          <div className="relative" ref={userMenuRef}>
            <button 
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center space-x-2 lg:space-x-3 p-1.5 lg:p-2 hover:bg-gray-100 rounded-lg transition"
            >
              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                {showAvatar ? (
                  <img 
                    src={profile.avatar_url} 
                    alt={profile.nome_completo || 'Avatar'} 
                    className="w-full h-full object-cover"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <span className="text-white font-medium text-sm">
                    {getUserInitials()}
                  </span>
                )}
              </div>
              
              <div className="hidden lg:block text-left">
                <p className="text-sm font-medium text-gray-900 truncate max-w-[120px]">
                  {getUserFirstName()}
                </p>
                <p className="text-xs text-gray-500 truncate max-w-[120px]">
                  {isSystemAdmin ? 'Gestor do Sistema' : (isTenantAdmin ? 'Administrador' : 'Usuário')}
                </p>
              </div>
              
              <ChevronDown className={`w-4 h-4 text-gray-600 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
            </button>
            
            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border py-1 z-50">
                {/* Cabeçalho do menu */}
                <div className="px-4 py-3 border-b">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-full flex items-center justify-center overflow-hidden flex-shrink-0">
                      {showAvatar ? (
                        <img 
                          src={profile.avatar_url} 
                          alt={profile.nome_completo || 'Avatar'} 
                          className="w-full h-full object-cover"
                          onError={() => setAvatarError(true)}
                        />
                      ) : (
                        <span className="text-white font-medium">
                          {getUserInitials()}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm truncate">{profile?.nome_completo || 'Usuário'}</p>
                      <p className="text-xs text-gray-500 truncate">{profile?.email || 'N/A'}</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    <span className={`px-2 py-0.5 text-xs rounded-full ${
                      isSystemAdmin ? 'bg-purple-100 text-purple-700' :
                      isTenantAdmin ? 'bg-blue-100 text-blue-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {isSystemAdmin ? 'Gestor SaaS' : (isTenantAdmin ? 'Administrador' : 'Usuário')}
                    </span>
                    {tenantAtual?.plano && !isSystemAdmin && (
                      <span className="px-2 py-0.5 text-xs rounded-full bg-green-100 text-green-700">
                        {tenantAtual.plano.toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>
                
                {/* Opções do menu - CLIENTE */}
                {!isSystemAdmin && (
                  <>
                    <button 
                      onClick={() => { navigate('/dashboard'); setShowUserMenu(false) }}
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                    >
                      <LayoutDashboard className="w-4 h-4 text-gray-500" />
                      Dashboard
                    </button>
                    
                    <button 
                      onClick={() => { navigate('/configuracoes/sistema'); setShowUserMenu(false) }}
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                    >
                      <Settings className="w-4 h-4 text-gray-500" />
                      Configurações do Sistema
                    </button>
                  </>
                )}
                
                {/* Opções do menu - GESTOR SaaS */}
                {isSystemAdmin && (
                  <>
                    <button 
                      onClick={() => { navigate('/dashboard-saas'); setShowUserMenu(false) }}
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                    >
                      <LayoutDashboard className="w-4 h-4 text-gray-500" />
                      Dashboard do Gestor
                    </button>
                    
                    <button 
                      onClick={() => { navigate('/tenants'); setShowUserMenu(false) }}
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                    >
                      <Database className="w-4 h-4 text-gray-500" />
                      Gerenciar Empresas
                    </button>
                    
                    <button 
                      onClick={() => { navigate('/planos'); setShowUserMenu(false) }}
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                    >
                      <Crown className="w-4 h-4 text-gray-500" />
                      Planos e Assinaturas
                    </button>
                    
                    <button 
                      onClick={() => { navigate('/configuracoes/conta'); setShowUserMenu(false) }}
                      className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                    >
                      <Settings className="w-4 h-4 text-gray-500" />
                      Configurações da Conta
                    </button>
                  </>
                )}
                
                {/* Opções comuns */}
                <button 
                  onClick={() => { navigate('/notificacoes'); setShowUserMenu(false) }}
                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                >
                  <Bell className="w-4 h-4 text-gray-500" />
                  Notificações
                </button>
                
                <button 
                  onClick={() => { navigate('/ajuda'); setShowUserMenu(false) }}
                  className="w-full px-4 py-2.5 text-left text-sm hover:bg-gray-50 flex items-center gap-3"
                >
                  <HelpCircle className="w-4 h-4 text-gray-500" />
                  Central de Ajuda
                </button>
                
                <hr className="my-1" />
                
                <button 
                  onClick={handleLogout}
                  className="w-full px-4 py-2.5 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-3"
                >
                  <LogOut className="w-4 h-4 text-red-500" />
                  Sair
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}