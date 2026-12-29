import { Outlet, useLocation } from 'react-router-dom'
import BackButton from '../components/layout/BackButton'
import AppHeader from '../components/layout/AppHeader'
import AppSidebar from '../components/layout/AppSidebar'
import MobileQuickActions from '../components/layout/MobileQuickActions'
import { NotificationProvider } from '../contexts/NotificationContext'

export default function AppLayout() {
  const { pathname } = useLocation()
  const isCallDisplay = pathname === '/clinica/painel-chamadas'

  return (
    <NotificationProvider>
      {isCallDisplay ? (
        <main className="min-h-screen w-full overflow-y-auto bg-slate-950">
          <BackButton floating />
          <Outlet />
        </main>
      ) : (
        <div className="flex h-screen bg-gray-50">
          <AppSidebar />
          <div className="flex-1 flex flex-col overflow-hidden">
            <AppHeader />
            <main className="flex-1 overflow-y-auto pb-24 md:pb-0">
              <Outlet />
            </main>
            <MobileQuickActions />
          </div>
        </div>
      )}
    </NotificationProvider>
  )
}
