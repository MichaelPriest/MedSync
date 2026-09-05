import fs from 'node:fs'

const replace = (file, from, to, label) => {
  let source = fs.readFileSync(file, 'utf8')
  if (!source.includes(from)) throw new Error(`Trecho não encontrado [${label}] em ${file}`)
  source = source.replace(from, to)
  fs.writeFileSync(file, source)
}

// App.jsx
replace('src/App.jsx',
  "import { TenantProvider } from './contexts/TenantContext'",
  "import { TenantProvider } from './contexts/TenantContext'\nimport { EntitlementsProvider, useEntitlements } from './contexts/EntitlementsContext'",
  'import EntitlementsContext')

replace('src/App.jsx',
  "  const { tenantAtual, loading: tenantLoading } = useTenant()",
  "  const { tenantAtual, loading: tenantLoading } = useTenant()\n  const { hasFeature, loading: entitlementsLoading, planSlug } = useEntitlements()",
  'ProtectedRoute entitlements')

replace('src/App.jsx',
  "  if (loading || (user && profile && requiredPlan && tenantLoading)) {",
  "  if (loading || (user && profile && ((requiredPlan && tenantLoading) || (feature && entitlementsLoading)))) {",
  'ProtectedRoute loading')

replace('src/App.jsx',
  "  if (requiredPlan) {\n    const planoAtual = tenantAtual?.plano || 'trial'\n    const nivelAtual = PLANOS_HIERARQUIA.indexOf(planoAtual)",
  "  if (feature && !hasFeature(feature)) {\n    return <Navigate to=\"/dashboard\" replace state={{ requiredFeature: feature, denied: true }} />\n  }\n\n  if (requiredPlan) {\n    const planoAtual = planSlug || tenantAtual?.plano || 'trial'\n    const nivelAtual = PLANOS_HIERARQUIA.indexOf(planoAtual)",
  'feature gate')

const routeReplacements = [
  ["<Route path=\"/dashboard\" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />", "<Route path=\"/dashboard\" element={<ProtectedRoute feature=\"dashboard\"><Dashboard /></ProtectedRoute>} />"],
  ["<Route path=\"/unidades\" element={<ProtectedRoute requiredPlan=\"trial\" feature=\"unidades\"><Unidades /></ProtectedRoute>} />", "<Route path=\"/unidades\" element={<ProtectedRoute feature=\"unidades\"><Unidades /></ProtectedRoute>} />"],
  ["<Route path=\"/convenios\" element={<ProtectedRoute><Convenios /></ProtectedRoute>} />", "<Route path=\"/convenios\" element={<ProtectedRoute feature=\"convenios\"><Convenios /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao\" element={<ProtectedRoute><Conciliacao /></ProtectedRoute>} />", "<Route path=\"/conciliacao\" element={<ProtectedRoute feature=\"conciliacoes\"><Conciliacao /></ProtectedRoute>} />"],
  ["<Route path=\"/relatorios\" element={<ProtectedRoute requiredPlan=\"basic\"><Relatorios /></ProtectedRoute>} />", "<Route path=\"/relatorios\" element={<ProtectedRoute feature=\"relatorios\"><Relatorios /></ProtectedRoute>} />"],
  ["<Route path=\"/notificacoes\" element={<ProtectedRoute><Notificacoes /></ProtectedRoute>} />", "<Route path=\"/notificacoes\" element={<ProtectedRoute feature=\"notificacoes\"><Notificacoes /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/nova\" element={<ProtectedRoute><NovaConciliacao /></ProtectedRoute>} />", "<Route path=\"/conciliacao/nova\" element={<ProtectedRoute feature=\"conciliacoes\"><NovaConciliacao /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/editar/:id\" element={<ProtectedRoute><EditarConciliacao /></ProtectedRoute>} />", "<Route path=\"/conciliacao/editar/:id\" element={<ProtectedRoute feature=\"conciliacoes\"><EditarConciliacao /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/detalhes/:id\" element={<ProtectedRoute><DetalhesConciliacao /></ProtectedRoute>} />", "<Route path=\"/conciliacao/detalhes/:id\" element={<ProtectedRoute feature=\"conciliacoes\"><DetalhesConciliacao /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/recebimento/:id\" element={<ProtectedRoute><Recebimento /></ProtectedRoute>} />", "<Route path=\"/conciliacao/recebimento/:id\" element={<ProtectedRoute feature=\"conciliacoes\"><Recebimento /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/glosas/:id\" element={<ProtectedRoute><Glosas /></ProtectedRoute>} />", "<Route path=\"/conciliacao/glosas/:id\" element={<ProtectedRoute feature=\"glosas\"><Glosas /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/recursos/:id\" element={<ProtectedRoute requiredPlan=\"basic\"><Recursos /></ProtectedRoute>} />", "<Route path=\"/conciliacao/recursos/:id\" element={<ProtectedRoute feature=\"recursos\"><Recursos /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/recebimento-recurso/:id\" element={<ProtectedRoute requiredPlan=\"basic\"><RecebimentoRecurso /></ProtectedRoute>} />", "<Route path=\"/conciliacao/recebimento-recurso/:id\" element={<ProtectedRoute feature=\"recebimento_recurso\"><RecebimentoRecurso /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/upload-nota-fiscal/:id\" element={<ProtectedRoute><UploadNotaFiscal /></ProtectedRoute>} />", "<Route path=\"/conciliacao/upload-nota-fiscal/:id\" element={<ProtectedRoute feature=\"conciliacoes\"><UploadNotaFiscal /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/upload-protocolo/:id\" element={<ProtectedRoute><UploadProtocolo /></ProtectedRoute>} />", "<Route path=\"/conciliacao/upload-protocolo/:id\" element={<ProtectedRoute feature=\"conciliacoes\"><UploadProtocolo /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/upload-xml/:id\" element={<ProtectedRoute><UploadXML /></ProtectedRoute>} />", "<Route path=\"/conciliacao/upload-xml/:id\" element={<ProtectedRoute feature=\"conciliacoes\"><UploadXML /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/listar/:id\" element={<ProtectedRoute><ListarConciliacoes /></ProtectedRoute>} />", "<Route path=\"/conciliacao/listar/:id\" element={<ProtectedRoute feature=\"conciliacoes\"><ListarConciliacoes /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/resumo/:id\" element={<ProtectedRoute><ResumoConciliacao /></ProtectedRoute>} />", "<Route path=\"/conciliacao/resumo/:id\" element={<ProtectedRoute feature=\"conciliacoes\"><ResumoConciliacao /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/importar-demonstrativo\" element={<ProtectedRoute><ImportarDemonstrativo /></ProtectedRoute>} />", "<Route path=\"/conciliacao/importar-demonstrativo\" element={<ProtectedRoute feature=\"importar_demonstrativo\"><ImportarDemonstrativo /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/guias/:id\" element={<ProtectedRoute><GuiasConciliacao /></ProtectedRoute>} />", "<Route path=\"/conciliacao/guias/:id\" element={<ProtectedRoute feature=\"conciliacoes\"><GuiasConciliacao /></ProtectedRoute>} />"],
  ["<Route path=\"/conciliacao/guia/:guiaId\" element={<ProtectedRoute><DetalhesGuia /></ProtectedRoute>} />", "<Route path=\"/conciliacao/guia/:guiaId\" element={<ProtectedRoute feature=\"conciliacoes\"><DetalhesGuia /></ProtectedRoute>} />"],
  ["<Route path=\"/integracoes/tiss/retornos\" element={<ProtectedRoute requiredPlan=\"basic\"><RetornosTiss /></ProtectedRoute>} />", "<Route path=\"/integracoes/tiss/retornos\" element={<ProtectedRoute feature=\"tiss_retornos\"><RetornosTiss /></ProtectedRoute>} />"],
  ["<Route path=\"/integracoes/tiss/retornos/:id\" element={<ProtectedRoute requiredPlan=\"basic\"><DetalheRetornoTiss /></ProtectedRoute>} />", "<Route path=\"/integracoes/tiss/retornos/:id\" element={<ProtectedRoute feature=\"tiss_retornos\"><DetalheRetornoTiss /></ProtectedRoute>} />"],
  ["<ProtectedRoute requiredPlan=\"basic\" requiredRoles={ADMIN_ROLES}>\n              <ConfiguracoesIntegracao />", "<ProtectedRoute feature=\"configuracoes_integracao\" requiredRoles={ADMIN_ROLES}>\n              <ConfiguracoesIntegracao />"],
  ["<ProtectedRoute requiredPlan=\"basic\" requiredRoles={ADMIN_ROLES}>\n              <ConfiguracoesSistema />", "<ProtectedRoute feature=\"configuracoes_sistema\" requiredRoles={ADMIN_ROLES}>\n              <ConfiguracoesSistema />"]
]
for (const [from, to] of routeReplacements) replace('src/App.jsx', from, to, `route ${from.slice(0, 50)}`)

replace('src/App.jsx',
  "        <TenantProvider>\n          <AppRoutes />\n        </TenantProvider>",
  "        <TenantProvider>\n          <EntitlementsProvider>\n            <AppRoutes />\n          </EntitlementsProvider>\n        </TenantProvider>",
  'provider wrapper')

// AppSidebar.jsx
replace('src/components/layout/AppSidebar.jsx',
  "import { useNotifications } from '../../contexts/NotificationContext'",
  "import { useNotifications } from '../../contexts/NotificationContext'\nimport { useEntitlements } from '../../contexts/EntitlementsContext'",
  'sidebar import')
replace('src/components/layout/AppSidebar.jsx',
  "  const { naoLidas: notificacoesNaoLidas } = useNotifications()",
  "  const { naoLidas: notificacoesNaoLidas } = useNotifications()\n  const { hasFeature, planSlug } = useEntitlements()",
  'sidebar hook')
replace('src/components/layout/AppSidebar.jsx',
  "    const plan = tenantAtual?.plano?.toUpperCase()",
  "    const plan = (planSlug || tenantAtual?.plano)?.toUpperCase()",
  'sidebar plan color')
replace('src/components/layout/AppSidebar.jsx',
  "  }, [tenantAtual?.plano])\n\n  // Obter ícone do plano",
  "  }, [planSlug, tenantAtual?.plano])\n\n  // Obter ícone do plano",
  'sidebar plan color deps')
replace('src/components/layout/AppSidebar.jsx',
  "    const plan = tenantAtual?.plano?.toUpperCase()",
  "    const plan = (planSlug || tenantAtual?.plano)?.toUpperCase()",
  'sidebar plan icon')
replace('src/components/layout/AppSidebar.jsx',
  "  }, [tenantAtual?.plano])\n\n  // Menu principal com grupos",
  "  }, [planSlug, tenantAtual?.plano])\n\n  // Menu principal com grupos",
  'sidebar plan icon deps')

const sidebarItems = [
  ["description: 'Visão geral do sistema'", "description: 'Visão geral do sistema',\n          feature: 'dashboard'"],
  ["description: 'Gerenciar conciliações'", "description: 'Gerenciar conciliações',\n          feature: 'conciliacoes'"],
  ["description: 'Importar arquivos de demonstrativo'", "description: 'Importar arquivos de demonstrativo',\n          feature: 'importar_demonstrativo'"],
  ["description: 'Mensagens recebidas das operadoras'", "description: 'Mensagens recebidas das operadoras',\n          feature: 'tiss_retornos'"],
  ["description: 'Gerenciar unidades'", "description: 'Gerenciar unidades',\n          feature: 'unidades'"],
  ["description: 'Gerenciar convênios'", "description: 'Gerenciar convênios',\n          feature: 'convenios'"],
  ["description: 'Relatórios e análises'", "description: 'Relatórios e análises',\n          feature: 'relatorios'"],
  ["description: 'Central de notificações'", "description: 'Central de notificações',\n          feature: 'notificacoes'"]
]
for (const [from, to] of sidebarItems) replace('src/components/layout/AppSidebar.jsx', from, to, `sidebar item ${from}`)

replace('src/components/layout/AppSidebar.jsx',
  "    { href: '/configuracoes/sistema', label: 'Configurações', icon: Settings },",
  "    { href: '/configuracoes/sistema', label: 'Configurações', icon: Settings, feature: 'configuracoes_sistema' },",
  'sidebar user config feature')

replace('src/components/layout/AppSidebar.jsx',
  "          {menuGroups.map((group) => {\n            const isExpanded = expandedMenus[group.id] !== false",
  "          {menuGroups.map((group) => {\n            const visibleItems = group.items.filter((item) => !item.feature || hasFeature(item.feature))\n            if (visibleItems.length === 0) return null\n            const isExpanded = expandedMenus[group.id] !== false",
  'sidebar visible items')
replace('src/components/layout/AppSidebar.jsx',
  "                    {group.items.map((item) => {",
  "                    {visibleItems.map((item) => {",
  'sidebar map visible')
replace('src/components/layout/AppSidebar.jsx',
  "                  {userMenuItems.map((item) => {\n                    const Icon = item.icon",
  "                  {userMenuItems.filter((item) => !item.feature || hasFeature(item.feature)).map((item) => {\n                    const Icon = item.icon",
  'sidebar user feature filter')
replace('src/components/layout/AppSidebar.jsx',
  "                    {tenantAtual.plano.toUpperCase()}",
  "                    {(planSlug || tenantAtual.plano).toUpperCase()}",
  'sidebar badge plan')

// MobileQuickActions.jsx
replace('src/components/layout/MobileQuickActions.jsx',
  "import { useNotifications } from '../../contexts/NotificationContext'",
  "import { useNotifications } from '../../contexts/NotificationContext'\nimport { useEntitlements } from '../../contexts/EntitlementsContext'",
  'mobile import')
replace('src/components/layout/MobileQuickActions.jsx',
  "    exact: true\n  },",
  "    exact: true,\n    feature: 'dashboard'\n  },",
  'mobile dashboard feature')
replace('src/components/layout/MobileQuickActions.jsx',
  "    icon: FileText,\n    exact: true\n  },",
  "    icon: FileText,\n    exact: true,\n    feature: 'conciliacoes'\n  },",
  'mobile conciliacoes feature')
replace('src/components/layout/MobileQuickActions.jsx',
  "    label: 'Importar',\n    icon: FileSpreadsheet\n  },",
  "    label: 'Importar',\n    icon: FileSpreadsheet,\n    feature: 'importar_demonstrativo'\n  },",
  'mobile importar feature')
replace('src/components/layout/MobileQuickActions.jsx',
  "    label: 'Retornos',\n    icon: Inbox\n  }",
  "    label: 'Retornos',\n    icon: Inbox,\n    feature: 'tiss_retornos'\n  }",
  'mobile retornos feature')
replace('src/components/layout/MobileQuickActions.jsx',
  "  const { naoLidas = 0 } = useNotifications()",
  "  const { naoLidas = 0 } = useNotifications()\n  const { hasFeature } = useEntitlements()\n  const visibleShortcuts = shortcuts.filter((item) => !item.feature || hasFeature(item.feature))",
  'mobile hook/filter')
replace('src/components/layout/MobileQuickActions.jsx',
  "        {shortcuts.map((item) => {",
  "        {visibleShortcuts.map((item) => {",
  'mobile visible shortcuts')

console.log('Integração de entitlements aplicada ao frontend.')
