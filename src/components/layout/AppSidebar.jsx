import { NavLink, useLocation } from 'react-router-dom'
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
  TrendingUp,
  Users,
  Calendar,
  FileSpreadsheet,
  Moon,
  Sun,
  LogOut,
  User,
  Award,
  Gift,
  Zap,
  Heart,
  Menu,
  X,
  ChevronDown,
  ChevronUp,
  BookOpen,
  MessageCircle,
  ExternalLink,
  Inbox
} from 'lucide-react'
import { useState, useEffect, useMemo, useCallback } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { useNotifications } from '../../contexts/NotificationContext'
import { useEntitlements } from '../../contexts/EntitlementsContext'
import { applyTheme, getSavedTheme, resolveTheme } from '../../lib/theme'

export default function AppSidebar() {
  const { tenantAtual } = useTenant()
  const { profile, signOut } = useAuth()
  const { naoLidas: notificacoesNaoLidas } = useNotifications()
  const { hasFeature, planSlug } = useEntitlements()
  const location = useLocation()

  const [collapsed, setCollapsed] = useState(false)
  const [logoError, setLogoError] = useState(false)
  const [tenantLogo, setTenantLogo] = useState(null)
  const [expandedMenus, setExpandedMenus] = useState({})
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [theme, setTheme] = useState(getSavedTheme)
  const isDarkMode = resolveTheme(theme) === 'dark'

  // Usa o mecanismo global de tema para manter data-theme/data-theme-mode
  // sincronizados com os tokens CSS do sistema.
  useEffect(() => {
    localStorage.setItem('theme', theme)
    applyTheme(theme)
  }, [theme])

  const toggleTheme = useCallback(() => {
    setTheme(prev => resolveTheme(prev) === 'dark' ? 'light' : 'dark')
  }, [])

  // Detectar mobile
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
      if (window.innerWidth < 768) {
        setCollapsed(false)
        setMobileOpen(false)
      }
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // A barra de navegação inferior abre o menu completo sem depender de botão flutuante.
  useEffect(() => {
    const openMobileSidebar = () => {
      if (window.innerWidth >= 768) return
      setIsMobile(true)
      setCollapsed(false)
      setMobileOpen(true)
    }

    window.addEventListener('medsync:open-mobile-sidebar', openMobileSidebar)
    return () => window.removeEventListener('medsync:open-mobile-sidebar', openMobileSidebar)
  }, [])

  // Carregar estado do colapso
  useEffect(() => {
    if (!isMobile) {
      const savedState = localStorage.getItem('sidebar_collapsed')
      if (savedState !== null) {
        setCollapsed(savedState === 'true')
      }
    }
  }, [isMobile])

  // Salvar estado do colapso
  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setMobileOpen(!mobileOpen)
      return
    }
    const newState = !collapsed
    setCollapsed(newState)
    localStorage.setItem('sidebar_collapsed', newState)
  }, [collapsed, isMobile, mobileOpen])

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

  // Toggle submenu
  const toggleMenu = useCallback((menuKey) => {
    setExpandedMenus(prev => ({
      ...prev,
      [menuKey]: !prev[menuKey]
    }))
  }, [])

  // Obter cor do plano
  const getPlanColor = useMemo(() => {
    const plan = (planSlug || tenantAtual?.plano)?.toUpperCase()
    switch(plan) {
      case 'ENTERPRISE': return 'from-purple-500 to-indigo-500'
      case 'PRO': return 'from-sky-500 to-blue-500'
      case 'BASIC': return 'from-emerald-500 to-teal-500'
      default: return 'from-gray-500 to-gray-600'
    }
  }, [planSlug, tenantAtual?.plano])

  // Obter ícone do plano
  const getPlanIcon = useMemo(() => {
    const plan = (planSlug || tenantAtual?.plano)?.toUpperCase()
    switch(plan) {
      case 'ENTERPRISE': return <Award className="w-3 h-3" />
      case 'PRO': return <Zap className="w-3 h-3" />
      case 'BASIC': return <Heart className="w-3 h-3" />
      default: return <Shield className="w-3 h-3" />
    }
  }, [planSlug, tenantAtual?.plano])

  // Menu principal com grupos
  const menuGroups = useMemo(() => [
    {
      id: 'principal',
      label: 'Principal',
      items: [
        {
          href: '/dashboard',
          label: 'Dashboard',
          icon: LayoutDashboard,
          color: 'text-sky-600',
          badge: null,
          description: 'Visão geral do sistema',
          feature: 'dashboard'
        },
        {
          href: '/conciliacao',
          label: 'Conciliações',
          icon: FileText,
          color: 'text-indigo-600',
          badge: null,
          description: 'Gerenciar conciliações',
          feature: 'conciliacoes'
        },
        {
          href: '/conciliacao/importar-demonstrativo',
          label: 'Importar Demonstrativo',
          icon: FileSpreadsheet,
          color: 'text-cyan-600',
          badge: null,
          description: 'Importar arquivos de demonstrativo',
          feature: 'importar_demonstrativo'
        },
        {
          href: '/integracoes/tiss/retornos',
          label: 'Retornos TISS',
          icon: Inbox,
          color: 'text-violet-600',
          badge: null,
          description: 'Mensagens recebidas das operadoras',
          feature: 'tiss_retornos'
        },
      ]
    },
    {
      id: 'cadastros',
      label: 'Cadastros',
      items: [
        {
          href: '/unidades',
          label: 'Unidades',
          icon: Building2,
          color: 'text-emerald-600',
          badge: null,
          description: 'Gerenciar unidades',
          feature: 'unidades'
        },
        {
          href: '/convenios',
          label: 'Convênios',
          icon: CreditCard,
          color: 'text-purple-600',
          badge: null,
          description: 'Gerenciar convênios',
          feature: 'convenios'
        },
      ]
    },
    {
      id: 'analises',
      label: 'Análises',
      items: [
        {
          href: '/relatorios',
          label: 'Relatórios',
          icon: BarChart3,
          color: 'text-amber-600',
          badge: 'NOVO',
          description: 'Relatórios e análises',
          feature: 'relatorios'
        },
        {
          href: '/notificacoes',
          label: 'Notificações',
          icon: Bell,
          color: 'text-rose-600',
          badge: notificacoesNaoLidas > 0 ? String(notificacoesNaoLidas) : null,
          description: 'Central de notificações',
          feature: 'notificacoes'
        },
      ]
    }
  ], [notificacoesNaoLidas])

  // Menu do usuário
  const userMenuItems = useMemo(() => [
    { href: '/perfil', label: 'Meu Perfil', icon: User },
    { href: '/configuracoes/sistema', label: 'Configurações', icon: Settings, feature: 'configuracoes_sistema' },
    { href: '/ajuda', label: 'Ajuda e Suporte', icon: HelpCircle },
    { href: '/documentacao', label: 'Documentação', icon: BookOpen },
  ], [])

  // Verificar se está ativo
  const isActive = useCallback((href) => {
    if (href === '/dashboard' && location.pathname === '/dashboard') return true
    if (href !== '/dashboard' && location.pathname.startsWith(href)) return true
    return false
  }, [location.pathname])

  // Logout
  const handleLogout = useCallback(async () => {
    await signOut()
  }, [signOut])

  // Sidebar classes
  const sidebarClasses = useMemo(() => {
    const base = 'bg-white border-r border-gray-100 flex flex-col transition-all duration-300 shadow-sm'
    const width = isMobile ? 'w-[min(86vw,20rem)]' : collapsed ? 'w-20' : 'w-64'
    const mobile = isMobile ? 'fixed inset-y-0 left-0 z-50 transform transition-transform duration-300' : ''
    const mobileOpenClass = isMobile && mobileOpen ? 'translate-x-0' : isMobile ? '-translate-x-full' : ''

    return `${base} ${width} ${mobile} ${mobileOpenClass}`
  }, [collapsed, isMobile, mobileOpen])

  function renderSidebarContent() {
    return (
      <>
        {/* Logo Area */}
        <div className={`p-4 border-b border-gray-100 ${collapsed ? 'px-2' : 'px-5'} shrink-0`}>
          <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'}`}>
            {tenantLogo && !logoError ? (
              <img
                src={tenantLogo}
                alt={tenantAtual?.nome || 'Logo'}
                className={`object-contain rounded-xl shadow-md ${collapsed ? 'w-10 h-10' : 'w-12 h-12'}`}
                onError={() => setLogoError(true)}
                loading="lazy"
              />
            ) : (
              <div className={`bg-gradient-to-br from-sky-500 to-indigo-500 rounded-xl flex items-center justify-center shadow-md ${
                collapsed ? 'w-10 h-10' : 'w-12 h-12'
              }`}>
                <Shield className="w-6 h-6 text-white" />
              </div>
            )}
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-bold text-xl bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent truncate">
                    MedSync
                  </span>
                  <Sparkles className="w-3 h-3 text-amber-500 flex-shrink-0" />
                </div>
                {tenantAtual?.plano && (
                  <span className={`text-xs px-2 py-0.5 rounded-full bg-gradient-to-r ${getPlanColor} text-white shadow-sm inline-flex items-center gap-1 mt-1`}>
                    {getPlanIcon}
                    {(planSlug || tenantAtual.plano).toUpperCase()}
                  </span>
                )}
                {tenantAtual?.nome && (
                  <p className="text-xs text-gray-500 truncate mt-0.5">{tenantAtual.nome}</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Menu Items */}
        <nav className="flex-1 px-3 py-4 overflow-y-auto scrollbar-thin scrollbar-thumb-gray-200 scrollbar-track-transparent">
          {menuGroups.map((group) => {
            const visibleItems = group.items.filter((item) => !item.feature || hasFeature(item.feature))
            if (visibleItems.length === 0) return null
            const isExpanded = expandedMenus[group.id] !== false

            return (
              <div key={group.id} className="mb-4">
                {!collapsed && (
                  <button
                    onClick={() => toggleMenu(group.id)}
                    className="w-full flex items-center justify-between px-2 py-1 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 transition"
                  >
                    <span>{group.label}</span>
                    {isExpanded ? (
                      <ChevronUp className="w-3 h-3" />
                    ) : (
                      <ChevronDown className="w-3 h-3" />
                    )}
                  </button>
                )}
                {(!collapsed || isExpanded) && (
                  <div className="space-y-1 mt-1">
                    {visibleItems.map((item) => {
                      const Icon = item.icon
                      const active = isActive(item.href)

                      return (
                        <NavLink
                          key={item.href}
                          to={item.href}
                          className={`
                            group flex items-center ${collapsed ? 'justify-center' : 'gap-3'}
                            px-3 py-2.5 rounded-xl transition-all duration-200 relative
                            ${active
                              ? 'bg-gradient-to-r from-sky-50 to-indigo-50 text-sky-700 shadow-sm'
                              : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            }
                          `}
                          title={collapsed ? item.label : ''}
                          onClick={() => isMobile && setMobileOpen(false)}
                        >
                          <div className={`p-1 rounded-lg transition-all duration-200 ${
                            collapsed ? '' : 'group-hover:scale-110'
                          }`}>
                            <Icon className={`w-5 h-5 flex-shrink-0 ${item.color}`} />
                          </div>
                          {!collapsed && (
                            <>
                              <span className="font-medium text-sm flex-1">{item.label}</span>
                              {item.badge && (
                                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                                  item.badge === 'NOVO'
                                    ? 'bg-gradient-to-r from-green-500 to-emerald-500 text-white shadow-sm'
                                    : 'bg-rose-100 text-rose-700'
                                }`}>
                                  {item.badge}
                                </span>
                              )}
                            </>
                          )}
                          {collapsed && item.badge && item.badge !== 'NOVO' && (
                            <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">
                              {item.badge}
                            </span>
                          )}
                          {collapsed && item.badge === 'NOVO' && (
                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-500 rounded-full" />
                          )}
                          {!collapsed && item.description && (
                            <span className="absolute bottom-0 left-12 text-[10px] text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                              {item.description}
                            </span>
                          )}
                        </NavLink>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="p-3 border-t border-gray-100 shrink-0">
          {/* User Profile */}
          {!collapsed && profile && (
            <div className="relative mb-3">
              <button
                onClick={() => setShowUserMenu(!showUserMenu)}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-gray-50 transition group"
              >
                <div className="w-9 h-9 rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 flex items-center justify-center text-white font-bold shadow-md flex-shrink-0">
                  {profile.nome?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="flex-1 text-left min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{profile.nome || 'Usuário'}</p>
                  <p className="text-xs text-gray-500 truncate">{profile.email || ''}</p>
                </div>
                <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
              </button>

              {showUserMenu && (
                <div className="absolute bottom-full left-0 right-0 mb-2 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50">
                  {userMenuItems.filter((item) => !item.feature || hasFeature(item.feature)).map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={item.href}
                        to={item.href}
                        className="flex items-center gap-3 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 transition"
                        onClick={() => setShowUserMenu(false)}
                      >
                        <Icon className="w-4 h-4 text-gray-400" />
                        {item.label}
                      </NavLink>
                    )
                  })}
                  <div className="border-t border-gray-100 my-1" />
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 px-4 py-2 text-sm text-rose-600 hover:bg-rose-50 transition w-full"
                  >
                    <LogOut className="w-4 h-4" />
                    Sair
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Botões de ação rápida */}
          <div className="flex items-center gap-2 mb-3">
            {!collapsed && (
              <button
                onClick={toggleTheme}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50 rounded-xl transition"
              >
                {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{isDarkMode ? 'Claro' : 'Escuro'}</span>
              </button>
            )}
            {collapsed && (
              <button
                onClick={toggleTheme}
                className="w-full flex justify-center px-3 py-2 text-gray-600 hover:bg-gray-50 rounded-xl transition"
                title="Alternar tema"
              >
                {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>
            )}
          </div>

          {/* Botão Recolher/Expandir */}
          <button
            onClick={toggleSidebar}
            className={`w-full flex items-center ${collapsed ? 'justify-center' : 'justify-between'}
              px-3 py-2.5 text-gray-500 hover:text-gray-700 hover:bg-gray-50 rounded-xl transition-all duration-200 group`}
            title={collapsed ? 'Expandir' : 'Recolher'}
          >
            {isMobile ? (
              <X className="w-4 h-4" />
            ) : collapsed ? (
              <ChevronRight className="w-4 h-4 group-hover:scale-110 transition" />
            ) : (
              <>
                <span className="text-sm">{isMobile ? 'Fechar' : 'Recolher menu'}</span>
                <ChevronLeft className="w-4 h-4 group-hover:scale-110 transition" />
              </>
            )}
          </button>

          {/* Versão do Sistema */}
          {!collapsed && (
            <div className="mt-3 pt-3 text-center border-t border-gray-100">
              <p className="text-xs text-gray-400">Versão 3.0.0</p>
              <p className="text-xs text-gray-400 mt-0.5">© 2026 MedSync</p>
            </div>
          )}
          {collapsed && (
            <div className="mt-3 pt-3 text-center border-t border-gray-100">
              <p className="text-[10px] text-gray-400">v3.0</p>
            </div>
          )}
        </div>

        {/* Botão Mobile para abrir */}
        {isMobile && !mobileOpen && (
          <button
            onClick={() => setMobileOpen(true)}
            className="hidden"
          >
            <Menu className="w-5 h-5 text-gray-600" />
          </button>
        )}
      </>
    )
  }

  // Overlay mobile
  if (isMobile && mobileOpen) {
    return (
      <>
        <div
          className="fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileOpen(false)}
        />
        <aside className={sidebarClasses}>
          {renderSidebarContent()}
        </aside>
      </>
    )
  }

  return (
    <aside className={sidebarClasses}>
      {renderSidebarContent()}
    </aside>
  )
}
