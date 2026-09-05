import { Outlet } from 'react-router-dom'
import AppHeader from '../components/layout/AppHeader'
import AppSidebar from '../components/layout/AppSidebar'
import MobileQuickActions from '../components/layout/MobileQuickActions'
import { NotificationProvider } from '../contexts/NotificationContext'

export default function AppLayout() {
  return (
    <NotificationProvider>
      <div className="flex h-screen bg-gray-50">
        <AppSidebar />
        <div className="flex-1 flex flex-col overflow-hidden">
          <AppHeader />
          <MobileQuickActions />
          <main className="flex-1 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </NotificationProvider>
  )
}
