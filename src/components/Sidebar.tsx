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
  { to: '/task', label: 'Tasks', icon: CheckSquare },
  { to: '/note', label: 'Notes', icon: StickyNote },
  { to: '/journal', label: 'Journal', icon: BookOpen },
  { to: '/settings', label: 'Settings', icon: Settings },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
]

export function Sidebar() {
  const { theme, toggle } = useTheme()

  return (
    <aside className="flex w-[200px] shrink-0 flex-col border-r border-line bg-surface p-3">
      <div className="flex items-center gap-2 px-2 pb-5 pt-1">
        <span className="h-[7px] w-[7px] rounded-full bg-accent" />
        <span className="font-serif text-[16px] text-ink">Runa</span>
      </div>

      <nav className="flex flex-col gap-0.5">
        {links.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[14px] transition-colors ${
                isActive
                  ? 'bg-accent-soft font-medium text-accent'
                  : 'text-muted hover:bg-surface-hover'
              }`
            }
          >
            <Icon size={17} strokeWidth={1.75} />
            {label}
          </NavLink>
        ))}
      </nav>

      <button
        onClick={toggle}
        className="mt-auto flex items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-[13px] text-muted hover:bg-surface-hover"
      >
        {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        {theme === 'dark' ? 'Light mode' : 'Dark mode'}
      </button>
    </aside>
  )
}