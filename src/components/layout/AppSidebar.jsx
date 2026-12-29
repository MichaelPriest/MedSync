import { NavLink, useLocation } from 'react-router-dom'
import {
  Award,
  BarChart3,
  Boxes,
  Package,
  DoorOpen,
  Bell,
  BookOpen,
  CalendarDays,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  CircleDollarSign,
  Cast,
  Landmark,
  Layers3,
  FileSpreadsheet,
  FileText,
  FileCode2,
  FileWarning,
  Heart,
  Inbox,
  LayoutDashboard,
  ListTodo,
  LogOut,
  Menu,
  Moon,
  Monitor,
  Scale,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Sun,
  Tablet,
  User,
  UserCog,
  UsersRound,
  WalletCards,
  X,
  Zap
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth } from '../../contexts/AuthContext'
import { useTenant } from '../../contexts/TenantContext'
import { useNotifications } from '../../contexts/NotificationContext'
import { useEntitlements } from '../../contexts/EntitlementsContext'
import { applyTheme, getSavedTheme, resolveTheme } from '../../lib/theme'
import ProductSwitcher from './ProductSwitcher'
import MedSyncSidebarIcon from './MedSyncSidebarIcons'

export default function AppSidebar() {
  const { tenantAtual, unidades, unidadeAtual, setUnidadeAtual } = useTenant()
  const { profile, signOut } = useAuth()
  const { naoLidas: notificacoesNaoLidas } = useNotifications()
  const { hasFeature, planSlug, plan, loading: planLoading } = useEntitlements()
  const location = useLocation()
  const isClinicRoute = location.pathname === '/clinica' || location.pathname.startsWith('/clinica/')

  const [collapsed, setCollapsed] = useState(false)
  const [logoError, setLogoError] = useState(false)
  const [avatarError, setAvatarError] = useState(false)
  const [tenantLogo, setTenantLogo] = useState(null)
  const [expandedMenus, setExpandedMenus] = useState({})
  const [showUserMenu, setShowUserMenu] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isDarkMode, setIsDarkMode] = useState(() => resolveTheme(getSavedTheme()) === 'dark')

  useEffect(() => {
    const sync = () => setIsDarkMode(resolveTheme(getSavedTheme()) === 'dark')
    window.addEventListener('medsync:theme-change', sync)
    window.addEventListener('storage', sync)
    sync()
    return () => { window.removeEventListener('medsync:theme-change', sync); window.removeEventListener('storage', sync) }
  }, [])

  const toggleTheme = useCallback(() => {
    const next = resolveTheme(getSavedTheme()) === 'dark' ? 'light' : 'dark'
    localStorage.setItem('theme', next)
    applyTheme(next)
    setIsDarkMode(next === 'dark')
  }, [])

  useEffect(() => {
    const checkMobile = () => {
      const mobile = window.innerWidth < 768
      setIsMobile(mobile)
      if (mobile) {
        setCollapsed(false)
        setMobileOpen(false)
      }
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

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

  useEffect(() => {
    if (isMobile) return
    const savedState = localStorage.getItem('sidebar_collapsed')
    if (savedState !== null) setCollapsed(savedState === 'true')
  }, [isMobile])

  useEffect(() => {
    if (isMobile) setMobileOpen(false)
  }, [location.pathname, isMobile])

  const toggleSidebar = useCallback(() => {
    if (isMobile) {
      setMobileOpen((prev) => !prev)
      return
    }
    setCollapsed((prev) => {
      const next = !prev
      localStorage.setItem('sidebar_collapsed', String(next))
      return next
    })
  }, [isMobile])

  useEffect(() => {
    if (tenantAtual?.configuracoes?.logo_url) {
      setTenantLogo(tenantAtual.configuracoes.logo_url)
      return
    }
    setTenantLogo(localStorage.getItem('tenant_logo') || null)
  }, [tenantAtual])

  useEffect(() => setLogoError(false), [tenantLogo])
  useEffect(() => setAvatarError(false), [profile?.avatar_url])

  const toggleMenu = useCallback((menuKey, defaultExpanded = false) => {
    setExpandedMenus((prev) => ({
      ...prev,
      [menuKey]: prev[menuKey] === undefined ? !defaultExpanded : !prev[menuKey]
    }))
  }, [])

  const getPlanColor = useMemo(() => {
    const plan = (planSlug || tenantAtual?.plano)?.toUpperCase()
    if (plan === 'ENTERPRISE') return 'from-purple-500 to-indigo-500'
    if (plan === 'PRO') return 'from-sky-500 to-blue-500'
    if (plan === 'BASIC') return 'from-emerald-500 to-teal-500'
    return 'from-gray-500 to-gray-600'
  }, [planSlug, tenantAtual?.plano])

  const getPlanIcon = useMemo(() => {
    const plan = (planSlug || tenantAtual?.plano)?.toUpperCase()
    if (plan === 'ENTERPRISE') return <Award className="h-3 w-3" />
    if (plan === 'PRO') return <Zap className="h-3 w-3" />
    if (plan === 'BASIC') return <Heart className="h-3 w-3" />
    return <Shield className="h-3 w-3" />
  }, [planSlug, tenantAtual?.plano])

  const menuGroups = useMemo(() => [
    {
      id: 'visao-geral',
      label: 'Visão Geral',
      items: [
        { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, color: 'text-sky-600', description: 'Visão geral do sistema', feature: 'dashboard' },
        { href: '/conciliacao/dashboard-executivo', label: 'Dashboard Executivo', icon: BarChart3, color: 'text-indigo-700', description: 'Indicadores financeiros consolidados', feature: 'conciliacoes' }
      ]
    },
    {
      id: 'clinica',
      label: 'Clínica',
      items: [
        { href: '/clinica', label: 'Visão Geral', icon: LayoutDashboard, color: 'text-sky-700', description: 'Dashboard operacional da clínica', feature: 'clinica_dashboard' },
        { href: '/clinica/pacientes', label: 'Pacientes', icon: UsersRound, color: 'text-sky-600', description: 'Pacientes e beneficiários TISS', feature: 'clinica_pacientes' },
        { href: '/clinica/profissionais', label: 'Profissionais', icon: UserCog, color: 'text-cyan-700', description: 'Profissionais, conselhos e CBO', feature: 'clinica_profissionais' },
        { href: '/clinica/agenda', label: 'Agenda', icon: CalendarDays, color: 'text-emerald-600', description: 'Agenda clínica e ambulatorial', feature: 'clinica_agenda' },
        { href: '/clinica/atendimentos', label: 'Atendimentos', icon: Stethoscope, color: 'text-indigo-600', description: 'Atendimento e origem da guia TISS', feature: 'clinica_atendimentos' },
        { href: '/clinica/autorizacoes', label: 'Autorizações TISS', icon: Shield, color: 'text-emerald-700', description: 'Consultar autorizações na operadora', feature: 'clinica_autorizacoes' },
        { href: '/clinica/prontuario', label: 'Prontuário', icon: BookOpen, color: 'text-sky-700', description: 'Evoluções e registros clínicos', feature: 'clinica_prontuario' },
        { href: '/clinica/anexos', label: 'Central de Anexos', icon: FileText, color: 'text-indigo-600', description: 'Documentos do paciente, atendimentos e guias', feature: 'clinica_prontuario' },
        { href: '/clinica/faturamento-tiss', label: 'Faturamento TISS', icon: FileText, color: 'text-violet-600', description: 'Procedimentos, guias e fila TISS', feature: 'clinica_faturamento_tiss' },
        { href: '/clinica/lotes-tiss', label: 'Lotes TISS', icon: Layers3, color: 'text-fuchsia-600', description: 'Agrupar guias por operadora e versão TISS', feature: 'clinica_lotes_tiss' },
        { href: '/clinica/financeiro', label: 'Financeiro da Clínica', icon: WalletCards, color: 'text-emerald-700', description: 'Receitas TISS, despesas e fluxo financeiro', feature: 'clinica_faturamento_tiss' },
        { href: '/clinica/compras-estoque', label: 'Compras e Estoque', icon: Boxes, color: 'text-amber-700', description: 'Fornecedores, materiais, compras e transferências', feature: 'clinica_faturamento_tiss' },
        { href: '/clinica/catalogo-itens', label: 'Cadastro de Itens', icon: Package, color: 'text-sky-700', description: 'Materiais, medicamentos, procedimentos, taxas e honorários', feature: 'clinica_faturamento_tiss' },
        { href: '/clinica/estrutura-fisica', label: 'Estrutura Física', icon: DoorOpen, color: 'text-sky-700', description: 'Prédios, andares, setores e salas', feature: 'clinica_agenda' },
      ]
    },
    {
      id: 'operacao',
      label: 'Operação',
      items: [
        { href: '/conciliacao', label: 'Conciliações', icon: FileText, color: 'text-indigo-600', description: 'Gerenciar conciliações', feature: 'conciliacoes' },
        { href: '/conciliacao/sem-xml', label: 'Faturamento sem XML', icon: FileSpreadsheet, color: 'text-emerald-600', description: 'Cadastrar e importar contas de convênios sem arquivo XML', feature: 'conciliacoes' },
        { href: '/conciliacao/pendencias', label: 'Central de Pendências', icon: ListTodo, color: 'text-rose-600', description: 'Priorizar pendências operacionais', feature: 'conciliacoes' },
        { href: '/conciliacao/importar-demonstrativo', label: 'Importar Demonstrativo', icon: FileSpreadsheet, color: 'text-cyan-600', description: 'Importar arquivos de demonstrativo', feature: 'importar_demonstrativo' }
      ]
    },
    {
      id: 'financeiro',
      label: 'Financeiro',
      items: [
        { href: '/conciliacao/revisao', label: 'Conferência e Fechamento', icon: Scale, color: 'text-amber-600', description: 'Conferir recebimentos e encerrar conciliações', feature: 'conciliacoes' },
        { href: '/conciliacao/bancaria', label: 'Conciliação Bancária', icon: Landmark, color: 'text-emerald-600', description: 'Comparar créditos bancários com conciliações', feature: 'conciliacoes' },
        { href: '/conciliacao/glosas-recursos', label: 'Glosas e Recursos', icon: CircleDollarSign, color: 'text-orange-600', description: 'Acompanhar glosas, recursos e deferimentos', feature: 'conciliacoes' },
        { href: '/conciliacao/fechamento-mensal', label: 'Fechamento Mensal', icon: Scale, color: 'text-amber-700', description: 'Consolidar posição financeira por competência', feature: 'conciliacoes' }
      ]
    },
    {
      id: 'tiss-integracoes',
      label: 'TISS e Integrações',
      items: [
        { href: '/integracoes/tiss/retornos', label: 'Retornos TISS', icon: Inbox, color: 'text-violet-600', description: 'Auditoria e exceções do webservice', feature: 'tiss_retornos' },
        { href: '/integracoes/tiss/atualizacao', label: 'Atualização TISS', icon: Zap, color: 'text-indigo-600', description: 'Solicitar demonstrativos e status via webservice', feature: 'tiss_retornos' },
        { href: '/integracoes/tiss/automacao', label: 'Automação TISS', icon: Zap, color: 'text-violet-700', description: 'Diagnosticar sincronização automática TISS', feature: 'tiss_retornos' }
      ]
    },
    {
      id: 'cadastros',
      label: 'Cadastros',
      items: [
        { href: '/unidades', label: 'Unidades', icon: Building2, color: 'text-emerald-600', description: 'Gerenciar unidades', feature: 'unidades' },
        { href: '/convenios', label: 'Convênios', icon: CreditCard, color: 'text-purple-600', description: 'Gerenciar convênios', feature: 'convenios' }
      ]
    },
    {
      id: 'analises-alertas',
      label: 'Análises e Alertas',
      items: [
        { href: '/relatorios', label: 'Relatórios', icon: BarChart3, color: 'text-amber-600', badge: 'NOVO', description: 'Relatórios e análises', feature: 'relatorios' },
        { href: '/notificacoes', label: 'Notificações', icon: Bell, color: 'text-rose-600', badge: notificacoesNaoLidas > 0 ? String(notificacoesNaoLidas) : null, description: 'Central de notificações', feature: 'notificacoes' }
      ]
    }
  ], [notificacoesNaoLidas])

  const displayMenuGroups = useMemo(() => {
    if (!isClinicRoute) return menuGroups.filter(group => group.id !== 'clinica').map(group => ({ ...group, items: group.items.filter(item => !item.href.startsWith('/clinica')) }))
    const clinic = menuGroups.find((group) => group.id === 'clinica')
    const analysis = menuGroups.find((group) => group.id === 'analises-alertas')
    return [
      {
        id: 'clinica-principal',
        label: 'MedSync Clínica',
        items: clinic?.items || [],
      },
      {
        id: 'clinica-administracao',
        label: 'Administração',
        items: [
          ...(analysis?.items || []).filter((item) => item.href === '/relatorios'),
          { href: '/configuracoes/sistema', label: 'Configurações', icon: Settings, color: 'text-slate-300', description: 'Configurações do sistema', feature: 'configuracoes_sistema' },
        ],
      },
    ]
  }, [isClinicRoute, menuGroups])

  const clinicMenuItems = useMemo(() => [
    { group: 'Início e recepção', href: '/clinica', label: 'Visão geral', icon: LayoutDashboard, feature: 'clinica_dashboard' },
    { group: 'Início e recepção', href: '/clinica/recepcao-tablet', label: 'Recepção', icon: Tablet, feature: 'clinica_agenda' },
    { group: 'Início e recepção', href: '/clinica/agenda', label: 'Agenda', icon: CalendarDays, feature: 'clinica_agenda' },
    { group: 'Início e recepção', href: '/clinica/fila-chamadas', label: 'Fila de chamadas', icon: ListTodo, feature: 'clinica_agenda' },
    { group: 'Início e recepção', href: '/clinica/painel-chamadas', label: 'Painel de chamadas / TV', icon: Monitor, feature: 'clinica_agenda' },

    { group: 'Assistência ao paciente', href: '/clinica/pacientes', label: 'Pacientes', icon: UsersRound, feature: 'clinica_pacientes' },
    { group: 'Assistência ao paciente', href: '/clinica/profissionais', label: 'Profissionais', icon: UserCog, feature: 'clinica_profissionais' },
    { group: 'Assistência ao paciente', href: '/clinica/atendimentos', label: 'Atendimentos', icon: Stethoscope, feature: 'clinica_atendimentos' },
    { group: 'Assistência ao paciente', href: '/clinica/prontuario', label: 'Prontuário', icon: BookOpen, feature: 'clinica_prontuario' },
    { group: 'Assistência ao paciente', href: '/clinica/anexos', label: 'Central de Anexos', icon: FileText, feature: 'clinica_prontuario' },

    { group: 'Convênios e TISS', href: '/clinica/autorizacoes', label: 'Autorizações', icon: ShieldCheck, feature: 'clinica_autorizacoes' },
    { group: 'Convênios e TISS', href: '/clinica/faturamento-tiss', label: 'Faturamento TISS', icon: FileText, feature: 'clinica_faturamento_tiss' },
    { group: 'Convênios e TISS', href: '/clinica/lotes-tiss', label: 'Lotes TISS', icon: Layers3, feature: 'clinica_lotes_tiss' },
    { group: 'Convênios e TISS', href: '/clinica/glosas-recursos', label: 'Glosas e recursos', icon: FileWarning, feature: 'clinica_faturamento_tiss' },

    { group: 'Financeiro e suprimentos', href: '/clinica/financeiro', label: 'Financeiro da clínica', icon: WalletCards, feature: 'clinica_faturamento_tiss' },
    { group: 'Financeiro e suprimentos', href: '/clinica/compras-estoque', label: 'Compras e Estoque', icon: Boxes, feature: 'clinica_faturamento_tiss' },
    { group: 'Financeiro e suprimentos', href: '/clinica/catalogo-itens', label: 'Cadastro de itens', icon: Package, feature: 'clinica_faturamento_tiss' },

    { group: 'Cadastros e administração', href: '/clinica/estrutura-fisica', label: 'Estrutura Física', icon: DoorOpen, feature: 'clinica_agenda' },
    { group: 'Cadastros e administração', href: '/clinica/unidades', label: 'Unidades', icon: Building2, feature: 'clinica_unidades' },
    { group: 'Cadastros e administração', href: '/clinica/convenios', label: 'Convênios', icon: Shield, feature: 'clinica_convenios' },
    { group: 'Cadastros e administração', href: '/clinica/tabelas', label: 'Tabelas TISS', icon: FileSpreadsheet, feature: 'clinica_tabelas' },
    { group: 'Cadastros e administração', href: '/clinica/contratos', label: 'Contratos e tabelas', icon: FileText, feature: 'clinica_tabelas' },
    { group: 'Cadastros e administração', href: '/clinica/configuracoes', label: 'Configurações da clínica', icon: Settings, feature: 'clinica_configuracoes' },
    { group: 'Cadastros e administração', href: '/clinica/regras-xml', label: 'Regras XML por operadora', icon: FileCode2, feature: 'clinica_configuracoes', roles: ['admin_grupo'] },

    { group: 'Relatórios e integração', href: '/clinica/relatorios', label: 'Relatórios da clínica', icon: BarChart3, feature: 'relatorios' },
    { group: 'Relatórios e integração', href: '/integracoes/tiss/retornos', label: 'Retornos TISS', icon: Inbox, feature: 'tiss_retornos' },
    { group: 'Relatórios e integração', href: '/integracoes/tiss/atualizacao', label: 'Atualização TISS', icon: Zap, feature: 'tiss_retornos' },
    { group: 'Relatórios e integração', href: '/integracoes/tiss/automacao', label: 'Automação TISS', icon: Zap, feature: 'tiss_retornos' },
  ], [])

  const userMenuItems = useMemo(() => [
    { href: '/configuracoes/conta', label: 'Meu Perfil', icon: User },
    { href: '/configuracoes/sistema', label: 'Configurações', icon: Settings, feature: 'configuracoes_sistema', roles: ['admin_grupo'] },
    { href: '/ajuda', label: 'Ajuda e Documentação', icon: BookOpen }
  ], [])

  const isActive = useCallback((href) => {
    if (href === '/dashboard' || href === '/clinica') return location.pathname === href
    if (href === '/conciliacao') return location.pathname === '/conciliacao'
    return location.pathname.startsWith(href)
  }, [location.pathname])

  const sidebarClasses = useMemo(() => {
    const base = isClinicRoute
      ? 'bg-white border-r border-slate-200/80 flex flex-col transition-all duration-300 shadow-[10px_0_35px_rgba(15,23,42,0.035)] text-slate-900'
      : 'bg-white border-r border-gray-100 flex flex-col transition-all duration-300 shadow-sm'
    const width = isMobile ? 'w-[min(86vw,20rem)]' : collapsed ? 'w-20 shrink-0' : 'w-64'
    const mobile = isMobile ? 'fixed inset-y-0 left-0 z-50 transform transition-transform duration-300' : ''
    const transform = isMobile && !mobileOpen ? '-translate-x-full' : 'translate-x-0'
    return `${base} ${width} ${mobile} ${transform}`
  }, [collapsed, isMobile, mobileOpen, isClinicRoute])

  const renderContent = () => isClinicRoute ? (
    <>
      <div className={`flex h-[72px] shrink-0 items-center border-b border-slate-100 px-4 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <div className={`flex min-w-0 items-center ${collapsed ? '' : 'gap-3'}`}>
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center">
            <span className="absolute h-8 w-3 rounded-full bg-gradient-to-b from-cyan-400 to-blue-600" />
            <span className="absolute h-3 w-8 rounded-full bg-gradient-to-r from-blue-600 to-indigo-600" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-[21px] font-extrabold tracking-[-0.03em] text-slate-950">MedSync</div>
              <p className="-mt-0.5 text-[10px] font-medium text-slate-400">Gestão que cuida</p>
            </div>
          )}
        </div>
        {!collapsed && !isMobile && (
          <button type="button" onClick={toggleSidebar} className="flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50">
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}
      </div>

      <ProductSwitcher collapsed={collapsed} onNavigate={() => isMobile && setMobileOpen(false)} />
      <nav className={`scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent flex-1 overflow-y-auto overflow-x-hidden py-4 ${collapsed ? 'px-2' : 'px-3'}`}>
        <div className="space-y-1">
          {clinicMenuItems.filter((item) => (!item.feature || hasFeature(item.feature)) && (!item.roles || item.roles.includes(profile?.role))).map((item, index, visibleItems) => {
            const Icon = item.icon
            const active = isActive(item.href)
            const showGroup = !collapsed && (index === 0 || visibleItems[index - 1]?.group !== item.group)
            return (
              <div key={item.href}>
                {showGroup && (
                  <div className={`${index ? 'mt-5' : 'mt-1'} mb-1.5 flex items-center gap-2 px-2 text-[10px] font-extrabold uppercase tracking-[0.10em] text-slate-500 dark:text-slate-400`}>
                    <MedSyncSidebarIcon section={item.group} compact />
                    <span>{item.group}</span>
                  </div>
                )}
                <NavLink
                  to={item.href}
                  aria-label={item.label} title={collapsed ? item.label : ''}
                  onClick={() => isMobile && setMobileOpen(false)}
                  className={`group relative flex min-h-11 items-center rounded-xl transition-all duration-150 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 ${collapsed ? 'justify-center px-1' : 'gap-3 px-3'} ${active
                    ? 'bg-gradient-to-r from-blue-50 to-indigo-50 text-[#0b56e8] shadow-[inset_0_0_0_1px_rgba(59,130,246,0.08)]'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-[#0b56e8]'}`}
                >
                  {active && <span className="absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-blue-500 to-indigo-500" />}
                  <MedSyncSidebarIcon href={item.href} fallback={Icon} active={active} />
                  {!collapsed && <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{item.label}</span>}
                </NavLink>
              </div>
            )
          })}
        </div>
      </nav>

      <div className="shrink-0 px-3 pb-4">
        <div className="mb-3 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDarkMode ? "Ativar modo claro" : "Ativar modo escuro"}
            aria-pressed={isDarkMode}
            className={`flex items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${isDarkMode ? "border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"} ${collapsed ? "w-full" : "flex-1 gap-2"}`}
            title={isDarkMode ? "Ativar modo claro" : "Ativar modo escuro"}
          >
            {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {!collapsed && <span>{isDarkMode ? "Modo claro" : "Modo escuro"}</span>}
          </button>
        </div>
        <div className="border-t border-slate-200 pt-2 dark:border-slate-700">
          <div className={`flex items-center rounded-xl py-2 ${collapsed ? 'justify-center' : 'gap-2 px-2'}`} title={tenantAtual?.nome || 'Empresa'}>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <Building2 className="h-4 w-4" />
            </div>
            {!collapsed && (
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100">{tenantAtual?.nome || 'Empresa'}</p>
                <select aria-label="Unidade ativa" value={unidadeAtual?.id ?? ''} onChange={(event) => setUnidadeAtual(event.target.value)} className="mt-0.5 w-full min-w-0 truncate rounded bg-transparent text-[11px] text-slate-600 focus-visible:outline focus-visible:outline-blue-500 dark:text-slate-300 dark:bg-slate-900">
                  <option value="">Todas as unidades</option>
                  {unidades.map((unidade) => <option key={unidade.id} value={unidade.id}>{unidade.nome}</option>)}
                </select>
              </div>
            )}
          </div>
          {!planLoading && (plan?.nome || planSlug || tenantAtual?.plano) && (
            <div className={`flex items-center text-slate-500 dark:text-slate-400 ${collapsed ? 'justify-center py-2' : 'gap-2 px-2 py-1'}`} title={`Plano: ${plan?.nome || planSlug || tenantAtual?.plano}`}>
              <ShieldCheck className="h-4 w-4 shrink-0" />
              {!collapsed && <span className="truncate text-[11px]">Plano: {plan?.nome || ({ pro: 'Profissional', basic: 'Básico', enterprise: 'Enterprise' }[String(planSlug || tenantAtual?.plano).toLowerCase()] || planSlug || tenantAtual?.plano)}</span>}
            </div>
          )}
        </div>
        {collapsed && !isMobile && (
          <button type="button" onClick={toggleSidebar} className="mx-auto flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm">
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </>
  ) : (
    <>
      <div className={`shrink-0 border-b p-4 ${collapsed ? 'px-2' : 'px-5'} ${isClinicRoute ? 'border-white/10' : 'border-gray-100'}`}>
        <div className={`flex items-center ${collapsed ? 'justify-center' : 'gap-3'}`}>
          {tenantLogo && !logoError ? (
            <img src={tenantLogo} alt={tenantAtual?.nome || 'Logo'} className={`rounded-xl object-contain shadow-md ${collapsed ? 'h-10 w-10' : 'h-12 w-12'}`} onError={() => setLogoError(true)} loading="lazy" />
          ) : (
            <div className={`flex items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-600 shadow-lg shadow-sky-950/20 ${collapsed ? 'h-10 w-10' : 'h-12 w-12'}`}>
              <Stethoscope className="h-6 w-6 text-white" />
            </div>
          )}
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1"><span className={`truncate text-xl font-bold ${isClinicRoute ? 'text-white' : 'bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent'}`}>MedSync</span><Sparkles className={`h-3 w-3 shrink-0 ${isClinicRoute ? 'text-sky-300' : 'text-amber-500'}`} /></div>
              {isClinicRoute && <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-300">Clínica</p>}
              {tenantAtual?.plano && <span className={`mt-1 inline-flex items-center gap-1 rounded-full bg-gradient-to-r px-2 py-0.5 text-xs text-white shadow-sm ${getPlanColor}`}>{getPlanIcon}{(planSlug || tenantAtual.plano).toUpperCase()}</span>}
              {tenantAtual?.nome && <p className={`mt-0.5 truncate text-xs ${isClinicRoute ? 'text-slate-400' : 'text-gray-500'}`}>{tenantAtual.nome}</p>}
            </div>
          )}
        </div>
      </div>

      {!isClinicRoute && <ProductSwitcher collapsed={collapsed} onNavigate={() => isMobile && setMobileOpen(false)} />}

      <nav className={`scrollbar-thin flex-1 overflow-y-auto overflow-x-hidden py-4 ${collapsed ? 'px-2' : 'px-3'} ${isClinicRoute ? 'scrollbar-thumb-slate-700 scrollbar-track-transparent' : 'scrollbar-thumb-gray-200 scrollbar-track-transparent'}`}>
        {displayMenuGroups.map((group) => {
          const visibleItems = group.items.filter((item) => (!item.feature || hasFeature(item.feature)) && (!item.roles || item.roles.includes(profile?.role)))
          if (!visibleItems.length) return null

          const groupIsActive = visibleItems.some((item) => isActive(item.href))
          const isExpanded = collapsed ? true : (expandedMenus[group.id] ?? groupIsActive)

          return (
            <div key={group.id} className="mb-2">
              {!collapsed && (
                <button
                  type="button"
                  onClick={() => toggleMenu(group.id, groupIsActive)}
                  aria-expanded={isExpanded}
                  aria-controls={`sidebar-group-${group.id}`}
                  className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${isClinicRoute
                    ? (groupIsActive ? 'border-sky-400/20 bg-sky-500/10 text-sky-200' : 'border-white/5 bg-white/[0.03] text-slate-400 hover:bg-white/[0.06] hover:text-white')
                    : (groupIsActive ? 'border-sky-100 bg-sky-50 text-sky-800' : 'border-gray-100 bg-white text-gray-600 hover:bg-gray-50')}`}
                >
                  <span className="flex min-w-0 items-center gap-2 text-xs font-bold uppercase tracking-wider"><MedSyncSidebarIcon section={group.label} compact active={groupIsActive}/><span>{group.label}</span></span>
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                </button>
              )}

              {isExpanded && (
                <div id={`sidebar-group-${group.id}`} className={`${collapsed ? 'mt-1 space-y-1' : (isClinicRoute ? 'ml-2 mt-1 space-y-1 border-l border-white/10 pl-2' : 'ml-2 mt-1 space-y-1 border-l border-gray-100 pl-2')}`}>
                  {visibleItems.map((item) => {
                    const Icon = item.icon
                    const active = isActive(item.href)
                    return (
                      <NavLink key={item.href} to={item.href} aria-label={item.label} title={collapsed ? item.label : ''} onClick={() => isMobile && setMobileOpen(false)} className={`group relative flex min-h-11 items-center rounded-xl py-2 transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 ${collapsed ? 'justify-center px-1' : 'gap-3 px-3'} ${isClinicRoute
                        ? (active ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-lg shadow-blue-950/25' : 'text-slate-300 hover:bg-white/[0.07] hover:text-white')
                        : (active ? 'bg-gradient-to-r from-sky-50 to-indigo-50 text-sky-700 shadow-sm' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900')}`}>
                        <MedSyncSidebarIcon href={item.href} fallback={Icon} active={active} />
                        {!collapsed && <><span className="flex-1 text-sm font-medium">{item.label}</span>{item.badge && <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${item.badge === 'NOVO' ? 'bg-emerald-500 text-white' : 'bg-rose-100 text-rose-700'}`}>{item.badge}</span>}</>}
                        {collapsed && item.badge && item.badge !== 'NOVO' && <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white">{item.badge}</span>}
                      </NavLink>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      <div className={`shrink-0 border-t p-3 ${isClinicRoute ? 'border-white/10' : 'border-gray-100'}`}>
        {profile && (
          collapsed ? (
            <NavLink
              to="/configuracoes/conta"
              className="mb-3 flex w-full justify-center rounded-xl p-2 transition hover:bg-gray-50"
              title={profile.nome_completo || profile.nome || 'Meu Perfil'}
            >
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 font-bold text-white shadow-md ring-2 ring-white">
                {(profile.nome_completo || profile.nome)?.[0]?.toUpperCase() || 'U'}
                {profile.avatar_url && !avatarError && (
                  <img
                    src={profile.avatar_url}
                    alt="Foto do usuário"
                    className="absolute inset-0 h-full w-full object-cover"
                    onError={() => setAvatarError(true)}
                  />
                )}
              </div>
            </NavLink>
          ) : (
            <div className="relative mb-3">
              <button type="button" onClick={() => setShowUserMenu((prev) => !prev)} className="group flex w-full items-center gap-3 rounded-xl px-3 py-2 transition hover:bg-gray-50">
                <div className="relative flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 font-bold text-white shadow-md ring-2 ring-white">
                  {(profile.nome_completo || profile.nome)?.[0]?.toUpperCase() || 'U'}
                  {profile.avatar_url && !avatarError && (
                    <img
                      src={profile.avatar_url}
                      alt="Foto do usuário"
                      className="absolute inset-0 h-full w-full object-cover"
                      onError={() => setAvatarError(true)}
                    />
                  )}
                </div>
                <div className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-medium text-gray-900">{profile.nome_completo || profile.nome || 'Usuário'}</p><p className="truncate text-xs text-gray-500">{profile.email || ''}</p></div>
                <ChevronDown className={`h-4 w-4 text-gray-400 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
              </button>
              {showUserMenu && (
                <div className="absolute bottom-full left-0 right-0 z-50 mb-2 rounded-xl border border-gray-100 bg-white py-2 shadow-lg">
                  {userMenuItems.filter((item) => (!item.feature || hasFeature(item.feature)) && (!item.roles || item.roles.includes(profile?.role))).map((item) => {
                    const Icon = item.icon
                    return <NavLink key={item.href} to={item.href} onClick={() => setShowUserMenu(false)} className="flex items-center gap-3 px-4 py-2 text-sm text-gray-700 transition hover:bg-gray-50"><MedSyncSidebarIcon href={item.href} fallback={Icon} compact/>{item.label}</NavLink>
                  })}
                  <div className="my-1 border-t border-gray-100" />
                  <button type="button" onClick={signOut} className="flex w-full items-center gap-3 px-4 py-2 text-sm text-rose-600 transition hover:bg-rose-50"><MedSyncSidebarIcon href="sair" fallback={LogOut} compact/>Sair</button>
                </div>
              )}
            </div>
          )
        )}

        <div className="mb-3 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={isDarkMode ? "Ativar modo claro" : "Ativar modo escuro"}
            aria-pressed={isDarkMode}
            className={`flex items-center justify-center rounded-xl border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 ${isDarkMode ? "border-slate-600 bg-slate-800 text-slate-100 hover:bg-slate-700" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"} ${collapsed ? "w-full" : "flex-1 gap-2"}`}
            title={isDarkMode ? "Ativar modo claro" : "Ativar modo escuro"}
          >
            {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {!collapsed && <span>{isDarkMode ? "Modo claro" : "Modo escuro"}</span>}
          </button>
        </div>

        <button type="button" onClick={toggleSidebar} className={`group flex w-full items-center rounded-xl px-3 py-2.5 text-gray-500 transition hover:bg-gray-50 hover:text-gray-700 ${collapsed ? 'justify-center' : 'justify-between'}`} title={collapsed ? 'Expandir' : 'Recolher'}>
          {isMobile ? <X className="h-4 w-4" /> : collapsed ? <ChevronRight className="h-4 w-4" /> : <><span className="text-sm">Recolher menu</span><ChevronLeft className="h-4 w-4" /></>}
        </button>

        {!collapsed ? <div className="mt-3 border-t border-gray-100 pt-3 text-center"><p className="text-xs text-gray-400">Versão 3.0.0</p><p className="mt-0.5 text-xs text-gray-400">© 2026 MedSync</p></div> : <div className="mt-3 border-t border-gray-100 pt-3 text-center"><p className="text-[10px] text-gray-400">v3.0</p></div>}
      </div>

      {isMobile && !mobileOpen && <button type="button" onClick={() => setMobileOpen(true)} className="hidden"><Menu className="h-5 w-5" /></button>}
    </>
  )

  if (isMobile && mobileOpen) {
    return <><div className="fixed inset-0 z-40 bg-black/50" onClick={() => setMobileOpen(false)} /><aside className={sidebarClasses}>{renderContent()}</aside></>
  }

  return <aside className={sidebarClasses}>{renderContent()}</aside>
}