import { Outlet } from 'react-router-dom'
import SaasHeader from '../components/layout/SaasHeader'
import SaasSidebar from '../components/layout/SaasSidebar'
import { NotificationProvider } from '../contexts/NotificationContext'

export default function SaasLayout() {
  return (
    <NotificationProvider>
      <div className="flex h-screen bg-gray-50">
        <SaasSidebar />
        <div className="flex-1 flex flex-col overflow-hidden">
          <SaasHeader />
          <main className="flex-1 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </NotificationProvider>
  )
}
