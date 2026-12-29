import BackButton from './BackButton'
import { useLocation, useNavigate } from 'react-router-dom'
import MedSyncSidebarIcon from './MedSyncSidebarIcons'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { useEntitlements } from '../../contexts/EntitlementsContext'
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
  Crown,
  Sparkles,
  Shield,
  Zap,
  Moon,
  Sun,
  Palette,
  Search,
  BarChart3,
  BookOpen,
  CalendarDays,
  CircleDollarSign,
  FileSpreadsheet,
  FileText,
  FileWarning,
  Layers3,
  ShieldCheck,
  Stethoscope,
  Tablet,
  UserCog,
  UsersRound,
  WalletCards
} from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import NotificationDropdown from '../notificacoes/NotificationDropdown'

export default function AppHeader() {
  const navigate = useNavigate()
  const location = useLocation()
  const isClinicRoute = location.pathname.startsWith('/clinica')
  const { profile, logout, isPlatformAdmin } = useAuth()
  const { tenantAtual, unidades, unidadeAtual, setUnidadeAtual, loading: loadingUnidades } = useTenant()
  const { hasFeature, activeProducts = [], products = {} } = useEntitlements()
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [showUnidadeMenu, setShowUnidadeMenu] = useState(false)
  const [avatarError, setAvatarError] = useState(false)
  const [clinicSearch, setClinicSearch] = useState('')
  const [clinicSearchOpen, setClinicSearchOpen] = useState(false)
  
  const userMenuRef = useRef(null)
  const unidadeMenuRef = useRef(null)

  useEffect(() => {
    if (!isClinicRoute) return undefined
    const handleShortcut = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setClinicSearchOpen(true)
        window.requestAnimationFrame(() => document.getElementById('medsync-clinic-global-search')?.focus())
      }
      if (event.key === 'Escape') setClinicSearchOpen(false)
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [isClinicRoute])

  const clinicQuickLinks = [
    { label: 'Dashboard da Clínica', description: 'Visão geral operacional', to: '/clinica', icon: LayoutDashboard, tone: 'sky' },
    { label: 'Pacientes e beneficiários', description: 'CPF, CNS, carteirinhas e elegibilidade', to: '/clinica/pacientes', icon: UsersRound, tone: 'sky' },
    { label: 'Profissionais', description: 'CBO, conselho, agenda e vínculos', to: '/clinica/profissionais', icon: UserCog, tone: 'cyan' },
    { label: 'Agenda', description: 'Consultas, exames e procedimentos', to: '/clinica/agenda', icon: CalendarDays, tone: 'sky' },
    { label: 'Recepção tablet', description: 'Check-in, assinatura e atendimento presencial', to: '/clinica/recepcao-tablet', icon: Tablet, tone: 'cyan' },
    { label: 'Atendimentos', description: 'Fila assistencial e workspace clínico', to: '/clinica/atendimentos', icon: Stethoscope, tone: 'emerald' },
    { label: 'Prontuário', description: 'Anamnese, evolução, prescrição e documentos', to: '/clinica/prontuario', icon: BookOpen, tone: 'emerald' },
    { label: 'Autorizações TISS', description: 'Consulta e retorno da operadora', to: '/clinica/autorizacoes', icon: ShieldCheck, tone: 'violet' },
    { label: 'Faturamento TISS', description: 'Guias, TUSS, CBO e valores', to: '/clinica/faturamento-tiss', icon: FileText, tone: 'violet' },
    { label: 'Lotes TISS', description: 'Agrupamento, XML e envio das guias', to: '/clinica/lotes-tiss', icon: Layers3, tone: 'violet' },
    { label: 'Glosas e recursos', description: 'Glosas, recursos e acompanhamento', to: '/clinica/glosas-recursos', icon: FileWarning, tone: 'rose' },
    { label: 'Financeiro', description: 'Contas, baixas e posição financeira', to: '/clinica/financeiro', icon: WalletCards, tone: 'emerald' },
    { label: 'Unidades', description: 'Cadastro e dados operacionais das unidades', to: '/clinica/unidades', icon: Building2, tone: 'slate' },
    { label: 'Convênios', description: 'Operadoras, TISS, contatos e integrações', to: '/clinica/convenios', icon: Shield, tone: 'slate' },
    { label: 'Tabelas TISS', description: 'Versões, XSDs, diárias e glosas ANS', to: '/clinica/tabelas', icon: FileSpreadsheet, tone: 'slate' },
    { label: 'Contratos e tabelas', description: 'Precificação, vigências e regras', to: '/clinica/contratos', icon: FileText, tone: 'slate' },
    { label: 'Configurações da Clínica', description: 'Agenda, numeração e regras assistenciais', to: '/clinica/configuracoes', icon: Settings, tone: 'slate' },
    { label: 'Relatórios da Clínica', description: 'Agenda, contas dos lotes, glosas e indicadores', to: '/clinica/relatorios', icon: BarChart3, tone: 'amber' },
    { label: 'Conciliação', description: 'Retornos, pagamentos, glosas e recursos', to: '/dashboard', icon: CircleDollarSign, tone: 'emerald' },
  ]
  const clinicShortcutToneClass = {
    sky: 'bg-sky-50 text-sky-600',
    cyan: 'bg-cyan-50 text-cyan-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    violet: 'bg-violet-50 text-violet-700',
    rose: 'bg-rose-50 text-rose-700',
    amber: 'bg-amber-50 text-amber-700',
    slate: 'bg-slate-100 text-slate-600',
  }

  const clinicSearchResults = clinicQuickLinks.filter((item) => {
    const term = clinicSearch.trim().toLowerCase()
    return !term || `${item.label} ${item.description}`.toLowerCase().includes(term)
  }).slice(0, 6)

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
    if (!isClinicRoute) window.location.reload()
  }

  const handleSelectTodasUnidades = () => {
    setUnidadeAtual(null)
    setShowUnidadeMenu(false)
    if (!isClinicRoute) window.location.reload()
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

  const productLabel = (key) => key === 'clinica' ? 'Clínica' : key === 'conciliacao' ? 'Conciliação' : key

  const productBadgeClass = (key) => key === 'clinica'
    ? 'bg-sky-100 text-sky-700'
    : 'bg-violet-100 text-violet-700'

  const productPlanLabel = (key) => {
    const slug = String(products?.[key]?.planSlug || '').trim()
    if (!slug || slug === 'custom') return ''
    return slug.toUpperCase()
  }

  // Verificar se deve mostrar avatar ou iniciais
  const showAvatar = profile?.avatar_url && !avatarError

  // Gestor SaaS é um privilégio global explícito, independente do plano do tenant.
  const isSystemAdmin = isPlatformAdmin === true
  
  // Verificar se é admin do tenant (cliente)
  const isTenantAdmin = profile?.role === 'admin_grupo'

  return (
    <header className={`sticky top-0 z-40 border-b backdrop-blur-xl ${isClinicRoute ? "h-[72px] border-slate-200/80 bg-white px-5 py-0 shadow-[0_4px_24px_rgba(15,23,42,0.03)] lg:px-6" : "border-gray-100 bg-white/80 px-4 py-3 shadow-sm lg:px-6"}`}>
      <div className={`flex items-center justify-between ${isClinicRoute ? 'h-full' : ''}`}>
        <BackButton />
        {isClinicRoute ? (
          <div className="relative min-w-0 w-full max-w-[720px]">
            <div className={`flex h-10 items-center gap-3 rounded-xl border bg-[#f7faff] px-3 shadow-inner shadow-slate-100/60 transition ${clinicSearchOpen ? 'border-blue-300 bg-white ring-4 ring-blue-50' : 'border-slate-200 hover:border-blue-200'}`}>
              <Search className="h-4.5 w-4.5 shrink-0 text-slate-400" />
              <input
                id="medsync-clinic-global-search"
                value={clinicSearch}
                onChange={(event) => { setClinicSearch(event.target.value); setClinicSearchOpen(true) }}
                onFocus={() => setClinicSearchOpen(true)}
                placeholder="Buscar módulos e atalhos da Clínica..."
                className="min-w-0 flex-1 bg-transparent py-2 text-[13px] text-slate-800 outline-none placeholder:text-slate-400"
              />
              <span className="hidden rounded-lg border border-slate-200 bg-white px-2 py-1 text-[10px] font-bold text-slate-400 sm:inline">⌘ K</span>
            </div>
            {clinicSearchOpen && (
              <>
                <button type="button" aria-label="Fechar busca" className="fixed inset-0 z-40 cursor-default" onClick={() => setClinicSearchOpen(false)} />
                <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-2xl shadow-slate-950/10">
                  <div className="flex items-center justify-between gap-3 px-3 py-2">
                    <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Acesso rápido da Clínica</p>
                    <span className="text-[9px] font-semibold text-slate-400">{clinicSearchResults.length} resultado(s)</span>
                  </div>
                  {clinicSearchResults.map((item) => {
                    const Icon = item.icon
                    return (
                    <button
                      key={item.to}
                      type="button"
                      onClick={() => { navigate(item.to); setClinicSearchOpen(false); setClinicSearch('') }}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-sky-50"
                    >
                      <span className={`flex h-8 w-8 items-center justify-center rounded-xl ${clinicShortcutToneClass[item.tone] || clinicShortcutToneClass.sky}`}>
                        <MedSyncSidebarIcon href={item.to} fallback={Icon} compact/>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-semibold text-slate-900">{item.label}</span>
                        <span className="block truncate text-xs text-slate-500">{item.description}</span>
                      </span>
                    </button>
                    )
                  })}
                  {!clinicSearchResults.length && <p className="px-3 py-6 text-center text-sm text-slate-500">Nenhum módulo encontrado.</p>}
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-4">
            <div className="hidden lg:block">
              <div className="w-10 h-10 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-xl flex items-center justify-center shadow-md">
                <Shield className="w-5 h-5 text-white" />
              </div>
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent flex items-center gap-2">
                Olá, {getUserFirstName()}
                <Sparkles className="w-4 h-4 text-amber-500" />
              </h1>
              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                <p className="text-sm text-gray-500 flex items-center gap-1">
                  <Building2 className="w-3 h-3" />
                  {getTenantName()}
                </p>
                {activeProducts.length > 0 && <span className="text-gray-300 hidden sm:inline">•</span>}
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeProducts.map((productKey) => (
                    <span key={productKey} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${productBadgeClass(productKey)}`}>
                      {productLabel(productKey)}
                      {productPlanLabel(productKey) && <span className="opacity-70">· {productPlanLabel(productKey)}</span>}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        
        <div className="flex items-center gap-2 lg:gap-3">
          {/* Seletor de Unidade - disponível sempre que houver contexto de unidades */}
          {unidades.length > 0 && (
            <div className="relative" ref={unidadeMenuRef}>
              <button
                onClick={() => setShowUnidadeMenu(!showUnidadeMenu)}
                className={`flex items-center gap-2 rounded-xl border bg-white transition shadow-sm ${isClinicRoute
                  ? 'h-11 border-slate-200 px-3 hover:border-cyan-300 hover:bg-cyan-50/40'
                  : 'border-gray-200 px-3 py-2 hover:bg-gray-50 lg:px-4'}`}
                disabled={loadingUnidades}
                title="Selecionar unidade"
              >
                <span className={`flex items-center justify-center rounded-lg ${isClinicRoute ? 'h-8 w-8 bg-emerald-50 text-emerald-600' : ''}`}>
                  <Building2 className={isClinicRoute ? 'h-4 w-4' : 'h-4 w-4 text-gray-500'} />
                </span>
                <span className="min-w-0 text-left">
                  {isClinicRoute && <span className="block text-[9px] font-extrabold uppercase tracking-wider text-emerald-600">Unidade</span>}
                  <span className={`block max-w-[150px] truncate font-semibold ${isClinicRoute ? 'text-[11px] text-slate-700' : 'hidden text-sm text-gray-700 sm:block'}`}>
                    {loadingUnidades ? (
                      <span className="flex items-center gap-1">
                        <Loader className="h-3 w-3 animate-spin" />
                        <span>Carregando...</span>
                      </span>
                    ) : (
                      unidadeAtual?.nome || 'Todas as Unidades'
                    )}
                  </span>
                </span>
                <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${showUnidadeMenu ? 'rotate-180' : ''}`} />
              </button>
              
              {showUnidadeMenu && unidades.length > 0 && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 animate-fadeIn">
                  <div className="px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    Selecione a Unidade
                  </div>
                  
                  <button
                    onClick={handleSelectTodasUnidades}
                    className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 transition flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-sky-100 group-hover:text-sky-600 transition">
                        <Building2 className="w-4 h-4" />
                      </div>
                      <span className="text-gray-700">Todas as Unidades</span>
                    </div>
                    {!unidadeAtual && (
                      <Check className="w-4 h-4 text-sky-600" />
                    )}
                  </button>
                  
                  <hr className="my-2 border-gray-100" />
                  
                  <div className="max-h-80 overflow-y-auto">
                    {unidades.map((unidade) => (
                      <button
                        key={unidade.id}
                        onClick={() => handleSelectUnidade(unidade.id)}
                        className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 transition flex items-center justify-between group"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-sky-100 group-hover:text-sky-600 transition">
                            <Building2 className="w-4 h-4" />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{unidade.nome}</p>
                            <p className="text-xs text-gray-500">{unidade.cidade}/{unidade.uf}</p>
                          </div>
                        </div>
                        {unidadeAtual?.id === unidade.id && (
                          <Check className="w-4 h-4 text-sky-600" />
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
              className={`flex items-center gap-2 rounded-xl transition group ${isClinicRoute ? 'px-2 py-1.5 hover:bg-slate-50' : 'p-1.5 lg:gap-3 lg:p-2 hover:bg-gray-100'}`}
            >
              <div className={`flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden transition ${isClinicRoute ? 'rounded-full bg-slate-100 ring-1 ring-slate-200' : 'rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 shadow-md group-hover:shadow-lg'}`}>
                {showAvatar ? (
                  <img 
                    src={profile.avatar_url} 
                    alt={profile.nome_completo || 'Avatar'} 
                    className="w-full h-full object-cover"
                    onError={() => setAvatarError(true)}
                  />
                ) : (
                  <span className="text-white font-semibold text-sm">
                    {getUserInitials()}
                  </span>
                )}
              </div>
              
              <div className="hidden lg:block text-left">
                <p className={`truncate text-sm font-semibold text-gray-900 ${isClinicRoute ? 'max-w-[150px]' : 'max-w-[120px]'}`}>
                  {getUserFirstName()}
                </p>
                <p className={`flex items-center gap-1 truncate text-xs text-gray-500 ${isClinicRoute ? 'max-w-[150px]' : 'max-w-[120px]'}`}>
                  {isSystemAdmin ? (
                    <>
                      <Crown className="w-3 h-3 text-amber-500" />
                      Gestor do Sistema
                    </>
                  ) : isTenantAdmin ? (
                    <>
                      <Shield className="w-3 h-3 text-sky-500" />
                      Administrador
                    </>
                  ) : (
                    'Usuário'
                  )}
                </p>
              </div>
              
              <ChevronDown className={`w-4 h-4 text-gray-500 transition-transform duration-200 ${showUserMenu ? 'rotate-180' : ''}`} />
            </button>
            
            {showUserMenu && (
              <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-gray-100 py-2 z-50 animate-fadeIn">
                {/* Cabeçalho do menu */}
                <div className="px-4 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white rounded-t-2xl">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gradient-to-br from-sky-500 to-indigo-500 rounded-xl flex items-center justify-center overflow-hidden flex-shrink-0 shadow-md">
                      {showAvatar ? (
                        <img 
                          src={profile.avatar_url} 
                          alt={profile.nome_completo || 'Avatar'} 
                          className="w-full h-full object-cover"
                          onError={() => setAvatarError(true)}
                        />
                      ) : (
                        <span className="text-white font-bold text-lg">
                          {getUserInitials()}
                        </span>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-gray-900 truncate">{profile?.nome_completo || 'Usuário'}</p>
                      <p className="text-xs text-gray-500 truncate">{profile?.email || 'N/A'}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2 flex-wrap">
                    <span className={`px-2.5 py-1 text-xs font-medium rounded-full ${
                      isSystemAdmin ? 'bg-gradient-to-r from-purple-100 to-indigo-100 text-purple-700' :
                      isTenantAdmin ? 'bg-gradient-to-r from-sky-100 to-blue-100 text-sky-700' :
                      'bg-gray-100 text-gray-700'
                    }`}>
                      {isSystemAdmin ? '👑 Gestor SaaS' : (isTenantAdmin ? '🛡️ Administrador' : '👤 Usuário')}
                    </span>
                    {!isSystemAdmin && activeProducts.map((productKey) => (
                      <span key={productKey} className={`px-2.5 py-1 text-xs font-semibold rounded-full ${productBadgeClass(productKey)}`}>
                        {productLabel(productKey)}{productPlanLabel(productKey) ? ` · ${productPlanLabel(productKey)}` : ''}
                      </span>
                    ))}
                  </div>
                </div>
                
                {/* Opções do menu - CLIENTE */}
                {!isSystemAdmin && (
                  <>
                    <button 
                      onClick={() => { navigate('/dashboard'); setShowUserMenu(false) }}
                      className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 transition flex items-center gap-3 group"
                    >
                      <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-sky-100 group-hover:text-sky-600 transition">
                        <LayoutDashboard className="w-4 h-4" />
                      </div>
                      <span className="text-gray-700 group-hover:text-gray-900">Dashboard</span>
                    </button>
                    
                    {isTenantAdmin && hasFeature('configuracoes_sistema') && (
                      <button 
                        onClick={() => { navigate('/configuracoes/sistema'); setShowUserMenu(false) }}
                        className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 transition flex items-center gap-3 group"
                      >
                        <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-sky-100 group-hover:text-sky-600 transition">
                          <Settings className="w-4 h-4" />
                        </div>
                        <span className="text-gray-700 group-hover:text-gray-900">Configurações do Sistema</span>
                      </button>
                    )}
                  </>
                )}
                
                {/* Opções do menu - GESTOR SaaS */}
                {isSystemAdmin && (
                  <>
                    <button 
                      onClick={() => { navigate('/dashboard-saas'); setShowUserMenu(false) }}
                      className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 transition flex items-center gap-3 group"
                    >
                      <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-purple-100 group-hover:text-purple-600 transition">
                        <LayoutDashboard className="w-4 h-4" />
                      </div>
                      <span className="text-gray-700 group-hover:text-gray-900">Dashboard do Gestor</span>
                    </button>
                    
                    <button 
                      onClick={() => { navigate('/tenants'); setShowUserMenu(false) }}
                      className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 transition flex items-center gap-3 group"
                    >
                      <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-emerald-100 group-hover:text-emerald-600 transition">
                        <Database className="w-4 h-4" />
                      </div>
                      <span className="text-gray-700 group-hover:text-gray-900">Gerenciar Empresas</span>
                    </button>
                    
                    <button 
                      onClick={() => { navigate('/planos'); setShowUserMenu(false) }}
                      className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 transition flex items-center gap-3 group"
                    >
                      <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-amber-100 group-hover:text-amber-600 transition">
                        <Crown className="w-4 h-4" />
                      </div>
                      <span className="text-gray-700 group-hover:text-gray-900">Planos e Assinaturas</span>
                    </button>
                    
                    <button 
                      onClick={() => { navigate('/saas/minha-conta'); setShowUserMenu(false) }}
                      className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 transition flex items-center gap-3 group"
                    >
                      <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-sky-100 group-hover:text-sky-600 transition">
                        <Settings className="w-4 h-4" />
                      </div>
                      <span className="text-gray-700 group-hover:text-gray-900">Configurações da Conta</span>
                    </button>
                  </>
                )}
                
                {profile?.role === 'admin_grupo' && <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-sky-50"
                  onClick={() => { setShowUserMenu(false); navigate('/assinante') }}>
                  <Crown className="h-4 w-4" /> Portal do assinante
                </button>}
                <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-sky-50"
                  onClick={() => { setShowUserMenu(false); navigate('/configuracoes/conta') }}>
                  <Settings className="h-4 w-4" /> Minha conta
                </button>
                <button type="button" className="flex w-full items-center gap-3 px-4 py-3 text-sm text-slate-700 hover:bg-sky-50"
                  onClick={() => { setShowUserMenu(false); navigate('/escolher-empresa?trocar=1') }}>
                  <Building2 className="h-4 w-4" /> Trocar empresa
                </button>
                {hasFeature('notificacoes') && (
                  <button 
                    onClick={() => { navigate('/notificacoes'); setShowUserMenu(false) }}
                    className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 transition flex items-center gap-3 group"
                  >
                    <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-sky-100 group-hover:text-sky-600 transition">
                      <Bell className="w-4 h-4" />
                    </div>
                    <span className="text-gray-700 group-hover:text-gray-900">Notificações</span>
                  </button>
                )}
                
                <button 
                  onClick={() => { navigate('/ajuda'); setShowUserMenu(false) }}
                  className="w-full px-4 py-3 text-left text-sm hover:bg-gray-50 transition flex items-center gap-3 group"
                >
                  <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-sky-100 group-hover:text-sky-600 transition">
                    <HelpCircle className="w-4 h-4" />
                  </div>
                  <span className="text-gray-700 group-hover:text-gray-900">Central de Ajuda</span>
                </button>
                
                <hr className="my-2 border-gray-100" />
                
                <button 
                  onClick={handleLogout}
                  className="w-full px-4 py-3 text-left text-sm hover:bg-rose-50 transition flex items-center gap-3 group"
                >
                  <div className="p-1.5 rounded-lg bg-gray-100 text-gray-600 group-hover:bg-rose-100 group-hover:text-rose-600 transition">
                    <LogOut className="w-4 h-4" />
                  </div>
                  <span className="text-gray-700 group-hover:text-rose-600">Sair</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}