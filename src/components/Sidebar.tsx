import { NavLink } from 'react-router-dom'
import {
  Home,
  MessageCircle,
  CheckSquare,
  StickyNote,
  BookOpen,
  Settings,
  Moon,
  Sun,
  CalendarDays,
} from 'lucide-react'
import { useTheme } from '../hooks/useTheme'

const links = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/chat', label: 'Chat', icon: MessageCircle },
  { to: '/journal', label: 'Journal', icon: BookOpen },
  // { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
]

export function Sidebar() {
  const { theme, toggle } = useTheme()

  return (
    <aside className="flex w-[300px] shrink-0 flex-col border-r border-line bg-surface p-3.5">
      {/* Brand */}
      <div className="flex items-center gap-2.5 px-2 pb-6 pt-1">
        <span className="h-[8px] w-[8px] rounded-full bg-accent" />
        <span className="font-serif text-[17px] text-ink">Runa</span>
      </div>

      {/* Nav */}
      <nav className="flex flex-col gap-0.5">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[15px]  transition ${
                isActive
                  ? 'bg-accent-soft font-medium text-accent'
                  : 'text-muted hover:bg-surface-hover'
              }`
            }
          >
            <Icon size={18} strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
      </nav>

      {/* Theme toggle */}
      <button
        onClick={toggle}
        className="mt-auto flex items-center gap-2.5 rounded-lg border border-line px-3 py-2.5 text-[14px] text-muted transition-colors hover:bg-surface-hover"
      >
        {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
        {theme === 'dark' ? 'Light mode' : 'Dark mode'}
      </button>
    </aside>
  )
}