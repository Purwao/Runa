import { Outlet } from 'react-router-dom'
import { Sidebar } from '../components/Sidebar'

export function AppLayout() {
  return (
    <div className="app-shell flex h-screen bg-app text-ink custom-scrollbar">
      <Sidebar />
      <main className="app-main min-w-0 flex-1 overflow-y-auto p-5 custom-scrollbar">
        <Outlet />
      </main>
    </div>
  )
}
