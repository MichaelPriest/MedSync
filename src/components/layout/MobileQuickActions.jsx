import { NavLink, useLocation } from 'react-router-dom'
import {
  BarChart3,
  Bell,
  FileSpreadsheet,
  FileText,
  Inbox,
  LayoutDashboard
} from 'lucide-react'
import { useNotifications } from '../../contexts/NotificationContext'

const shortcuts = [
  {
    href: '/dashboard',
    label: 'Início',
    icon: LayoutDashboard,
    exact: true
  },
  {
    href: '/conciliacao',
    label: 'Conciliações',
    icon: FileText,
    exact: true
  },
  {
    href: '/conciliacao/importar-demonstrativo',
    label: 'Importar',
    icon: FileSpreadsheet
  },
  {
    href: '/integracoes/tiss/retornos',
    label: 'Retornos',
    icon: Inbox
  },
  {
    href: '/relatorios',
    label: 'Relatórios',
    icon: BarChart3
  },
  {
    href: '/notificacoes',
    label: 'Alertas',
    icon: Bell,
    showNotificationBadge: true
  }
]

export default function MobileQuickActions() {
  const location = useLocation()
  const { naoLidas = 0 } = useNotifications()

  const isActive = (item) => {
    if (item.exact) return location.pathname === item.href
    return location.pathname.startsWith(item.href)
  }

  return (
    <nav
      className="md:hidden shrink-0 border-b border-gray-100 bg-white/95 backdrop-blur-md shadow-sm"
      aria-label="Atalhos rápidos"
    >
      <div className="flex items-stretch gap-1 overflow-x-auto px-2 py-2 scrollbar-none">
        {shortcuts.map((item) => {
          const Icon = item.icon
          const active = isActive(item)
          const badge = item.showNotificationBadge && naoLidas > 0
            ? (naoLidas > 99 ? '99+' : String(naoLidas))
            : null

          return (
            <NavLink
              key={item.href}
              to={item.href}
              aria-current={active ? 'page' : undefined}
              className={`relative flex min-w-[72px] flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-medium transition-all duration-200 ${
                active
                  ? 'bg-gradient-to-r from-sky-50 to-indigo-50 text-sky-700 shadow-sm'
                  : 'text-gray-500 hover:bg-gray-50 hover:text-gray-800'
              }`}
            >
              <span className="relative">
                <Icon className={`h-5 w-5 ${active ? 'text-sky-600' : 'text-gray-500'}`} />
                {badge && (
                  <span className="absolute -right-3 -top-2 min-w-5 rounded-full bg-rose-500 px-1 text-center text-[9px] font-bold leading-5 text-white shadow-sm">
                    {badge}
                  </span>
                )}
              </span>
              <span className="whitespace-nowrap">{item.label}</span>
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
