import fs from 'node:fs'

const sidebarPath = 'src/components/layout/AppSidebar.jsx'
const dropdownPath = 'src/components/notificacoes/NotificationDropdown.jsx'
const qualityPath = '.github/workflows/quality.yml'

let sidebar = fs.readFileSync(sidebarPath, 'utf8')
let dropdown = fs.readFileSync(dropdownPath, 'utf8')
let quality = fs.readFileSync(qualityPath, 'utf8')

const replaceOnce = (source, oldValue, newValue, label) => {
  const occurrences = source.split(oldValue).length - 1
  if (occurrences !== 1) {
    throw new Error(`${label}: esperada 1 ocorrência, encontradas ${occurrences}`)
  }
  return source.replace(oldValue, newValue)
}

sidebar = replaceOnce(
  sidebar,
  "import { useTenant } from '../../contexts/TenantContext'",
  "import { useTenant } from '../../contexts/TenantContext'\nimport { useNotifications } from '../../contexts/NotificationContext'\nimport { applyTheme, getSavedTheme, resolveTheme } from '../../lib/theme'",
  'imports do sidebar'
)

sidebar = replaceOnce(
  sidebar,
  "  const { profile, signOut } = useAuth()\n  const location = useLocation()",
  "  const { profile, signOut } = useAuth()\n  const { naoLidas: notificacoesNaoLidas } = useNotifications()\n  const location = useLocation()",
  'contador compartilhado no sidebar'
)

const oldThemeBlock = `  // ✅ TEMA SIMPLIFICADO (sem ThemeContext)\n  const [theme, setTheme] = useState(() => {\n    const saved = localStorage.getItem('theme')\n    return saved || 'light'\n  })\n\n  // Salvar tema\n  useEffect(() => {\n    localStorage.setItem('theme', theme)\n    document.documentElement.className = theme\n  }, [theme])\n\n  const toggleTheme = useCallback(() => {\n    setTheme(prev => prev === 'light' ? 'dark' : 'light')\n  }, [])`

const newThemeBlock = `  const [theme, setTheme] = useState(getSavedTheme)\n  const isDarkMode = resolveTheme(theme) === 'dark'\n\n  // Usa o mecanismo global de tema para manter data-theme/data-theme-mode\n  // sincronizados com os tokens CSS do sistema.\n  useEffect(() => {\n    localStorage.setItem('theme', theme)\n    applyTheme(theme)\n  }, [theme])\n\n  const toggleTheme = useCallback(() => {\n    setTheme(prev => resolveTheme(prev) === 'dark' ? 'light' : 'dark')\n  }, [])`

sidebar = replaceOnce(sidebar, oldThemeBlock, newThemeBlock, 'tema do sidebar')

sidebar = replaceOnce(
  sidebar,
  "          badge: '3',\n          description: 'Central de notificações'",
  "          badge: notificacoesNaoLidas > 0 ? String(notificacoesNaoLidas) : null,\n          description: 'Central de notificações'",
  'badge real de notificações'
)

sidebar = replaceOnce(
  sidebar,
  "  ], [])\n\n  // Menu do usuário",
  "  ], [notificacoesNaoLidas])\n\n  // Menu do usuário",
  'dependência do menu de notificações'
)

sidebar = sidebar.replaceAll("theme === 'dark'", 'isDarkMode')

sidebar = replaceOnce(
  sidebar,
  `                          {collapsed && item.badge && (\n                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-rose-500 rounded-full animate-pulse" />\n                          )}`,
  `                          {collapsed && item.badge && item.badge !== 'NOVO' && (\n                            <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center leading-none">\n                              {item.badge}\n                            </span>\n                          )}\n                          {collapsed && item.badge === 'NOVO' && (\n                            <span className="absolute -top-1 -right-1 w-2 h-2 bg-emerald-500 rounded-full" />\n                          )}`,
  'badge recolhido do sidebar'
)

dropdown = replaceOnce(
  dropdown,
  "import { supabase } from '../../lib/supabase/client'\n",
  '',
  'remover realtime duplicado do dropdown'
)

dropdown = replaceOnce(
  dropdown,
  "import { useTenant } from '../../contexts/TenantContext'",
  "import { useTenant } from '../../contexts/TenantContext'\nimport { useNotifications } from '../../contexts/NotificationContext'",
  'contexto de notificações no dropdown'
)

dropdown = replaceOnce(
  dropdown,
  "  const { tenantAtual } = useTenant()\n  const [isOpen, setIsOpen] = useState(false)",
  "  const { tenantAtual } = useTenant()\n  const { naoLidas, novaNotificacao, notificacoesVersion, refreshNotificacoes } = useNotifications()\n  const [isOpen, setIsOpen] = useState(false)",
  'estado compartilhado no dropdown'
)

dropdown = replaceOnce(
  dropdown,
  "  const [loading, setLoading] = useState(false)\n  const [naoLidas, setNaoLidas] = useState(0)\n  const [novaNotificacao, setNovaNotificacao] = useState(false)\n  const dropdownRef = useRef(null)",
  "  const [loading, setLoading] = useState(false)\n  const dropdownRef = useRef(null)",
  'remover contador local do dropdown'
)

const firstEffect = dropdown.indexOf("  useEffect(() => {\n    if (profile?.id && tenantAtual?.id) {")
const clickOutsideEffect = dropdown.indexOf("  useEffect(() => {\n    const handleClickOutside", firstEffect)
if (firstEffect < 0 || clickOutsideEffect < 0) {
  throw new Error('bloco realtime antigo do dropdown não encontrado')
}

const sharedEffects = `  useEffect(() => {\n    if (profile?.id && tenantAtual?.id) {\n      carregarNotificacoes()\n      refreshNotificacoes()\n    }\n  }, [profile?.id, tenantAtual?.id, refreshNotificacoes])\n\n  useEffect(() => {\n    if (isOpen && profile?.id && tenantAtual?.id) {\n      carregarNotificacoes()\n    }\n  }, [notificacoesVersion])\n\n`

dropdown = dropdown.slice(0, firstEffect) + sharedEffects + dropdown.slice(clickOutsideEffect)

const countStart = dropdown.indexOf('  const carregarContagem = async () => {')
const markReadStart = dropdown.indexOf('  const handleMarcarComoLida = async (id) => {', countStart)
if (countStart < 0 || markReadStart < 0) {
  throw new Error('função carregarContagem não encontrada')
}

dropdown = dropdown.slice(0, countStart) + `  const carregarContagem = async () => {\n    await refreshNotificacoes()\n  }\n\n` + dropdown.slice(markReadStart)

dropdown = replaceOnce(
  dropdown,
  '      setNaoLidas(0)',
  '      await refreshNotificacoes()',
  'marcar todas atualiza contador compartilhado'
)

dropdown = replaceOnce(
  dropdown,
  "            {naoLidas > 9 ? '9+' : naoLidas}",
  '            {naoLidas}',
  'badge mostra quantidade real'
)

quality = replaceOnce(
  quality,
  '          src/pages/app/Relatorios.jsx\n          src/pages/app/UploadNotaFiscal.jsx',
  '          src/pages/app/Relatorios.jsx\n          src/components/layout/AppSidebar.jsx\n          src/components/notificacoes/NotificationDropdown.jsx\n          src/contexts/NotificationContext.jsx\n          src/layouts/AppLayout.jsx\n          src/pages/app/UploadNotaFiscal.jsx',
  'quality gate UI crítica'
)

fs.writeFileSync(sidebarPath, sidebar)
fs.writeFileSync(dropdownPath, dropdown)
fs.writeFileSync(qualityPath, quality)
console.log('Sidebar, tema e contador compartilhado de notificações corrigidos.')
