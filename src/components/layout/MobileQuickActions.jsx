import { NavLink, useLocation } from 'react-router-dom'
import {
  FileSpreadsheet,
  FileText,
  Inbox,
  LayoutDashboard,
  Menu
} from 'lucide-react'
import { useNotifications } from '../../contexts/NotificationContext'
import { useEntitlements } from '../../contexts/EntitlementsContext'
import MedSyncIcon from '../ui/MedSyncIcon'

const shortcuts = [
  {
    href: '/dashboard',
    label: 'Início',
    icon: LayoutDashboard,
    exact: true,
    feature: 'dashboard'
  },
  {
    href: '/conciliacao',
    label: 'Conciliações',
    icon: FileText,
    exact: true,
    feature: 'conciliacoes'
  },
  {
    href: '/conciliacao/importar-demonstrativo',
    label: 'Importar',
    icon: FileSpreadsheet,
    feature: 'importar_demonstrativo'
  },
  {
    href: '/integracoes/tiss/retornos',
    label: 'Retornos',
    icon: Inbox,
    feature: 'tiss_retornos'
  }
]

export default function MobileQuickActions() {
  const location = useLocation()
  const { naoLidas = 0 } = useNotifications()
  const { hasFeature } = useEntitlements()
  const visibleShortcuts = shortcuts.filter((item) => !item.feature || hasFeature(item.feature))

  const isActive = (item) => {
    if (item.exact) return location.pathname === item.href
    return location.pathname.startsWith(item.href)
  }

  const abrirMenu = () => {
    window.dispatchEvent(new CustomEvent('medsync:open-mobile-sidebar'))
  }

  const badge = naoLidas > 0 ? (naoLidas > 99 ? '99+' : String(naoLidas)) : null

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur-xl md:hidden"
      aria-label="Navegação principal mobile"
    >
      <div
        className="grid min-h-[64px] items-stretch px-1"
        style={{ gridTemplateColumns: `repeat(${visibleShortcuts.length + 1}, minmax(0, 1fr))` }}
      >
        {visibleShortcuts.map((item) => {
          const Icon = item.icon
          const active = isActive(item)

          return (
            <NavLink
              key={item.href}
              to={item.href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium transition-all duration-200 ${
                active
                  ? 'text-sky-700'
                  : 'text-gray-500 active:bg-gray-100'
              }`}
            >
              <span className={`rounded-xl p-1.5 transition ${active ? 'bg-sky-50 text-sky-600' : 'text-gray-500'}`}>
                <MedSyncIcon label={item.label} href={item.href} icon={Icon} active={active} size="md" />
              </span>
              <span className="max-w-full truncate">{item.label}</span>
              {active && <span className="absolute bottom-1 h-0.5 w-5 rounded-full bg-sky-500" />}
            </NavLink>
          )
        })}

        <button
          type="button"
          onClick={abrirMenu}
          className="relative flex min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2 text-[10px] font-medium text-gray-500 transition active:bg-gray-100"
          aria-label="Abrir menu principal"
        >
          <span className="relative rounded-xl p-1.5 text-gray-600">
            <MedSyncIcon name="configuracoes" icon={Menu} size="md" />
            {badge && (
              <span className="absolute -right-2 -top-2 min-w-5 rounded-full bg-rose-500 px-1 text-center text-[9px] font-bold leading-5 text-white shadow-sm">
                {badge}
              </span>
            )}
          </span>
          <span>Menu</span>
        </button>
      </div>
    </nav>
  )
}
