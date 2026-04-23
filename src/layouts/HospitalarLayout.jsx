import { Outlet } from 'react-router-dom'
import HospitalarSidebar from '../components/layout/HospitalarSidebar'

export default function HospitalarLayout() {
  return (
    <div className="flex h-screen bg-slate-100">
      <HospitalarSidebar />
      <main className="flex-1 overflow-y-auto p-1">
        <Outlet />
      </main>
    </div>
  )
}
