import { NavLink } from 'react-router-dom'
import {
  Home,
  MessageCircle,
  CheckSquare,
  BookOpen,
  CalendarDays,
  Network,
} from 'lucide-react'

const links = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/journal', label: 'Journal', icon: BookOpen },
  // { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/people', label: 'People', icon: Network },
]

export function Sidebar() {
  return (
    <aside className="app-sidebar flex w-[220px] shrink-0 flex-col border-r border-line bg-surface p-3">
      {/* Brand */}
      <div className="flex items-center gap-2.5 px-2 pb-5 pt-1">
        <span className="h-2 w-2 rounded-sm bg-accent" />
        <span className="text-[14px] font-semibold tracking-[-0.03em] text-ink">Runa</span>
      </div>

      {/* Nav */}
      <nav className="flex flex-col gap-0.5">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `sidebar-link relative flex items-center gap-2.5 rounded-md px-3 py-2 text-[13px] transition-colors ${
                isActive
                  ? 'nav-active bg-accent-soft font-medium text-ink'
                  : 'text-muted hover:bg-surface-hover'
              }`
            }
          >
            <Icon size={16} strokeWidth={1.6} />
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  )
}
