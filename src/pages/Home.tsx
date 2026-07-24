import { useEffect } from "react"
import {useRunaAPI} from "../hooks/useRunaAPI"
function greeting() {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export function Home() {
  
  useEffect(() => {
    useRunaAPI();
  }, []);

  return (
    <div className="max-w-2xl">
      <h1 className="mb-1 font-serif text-[26px] font-normal text-ink">{greeting()}</h1>
      <p className="mb-6 text-[14px] text-muted">Here's where things stand.</p>

      <div className="mb-3.5 grid grid-cols-2 gap-3.5">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="mb-2.5 text-[13px] text-muted">Due today</p>
          <ul className="space-y-1.5 text-[14px]">
            <li>Finish onboarding draft</li>
            <li>Reply to Priya</li>
            <li>Renew domain</li>
          </ul>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="mb-2.5 text-[13px] text-muted">Recent notes</p>
          <ul className="space-y-1.5 text-[14px]">
            <li>Ideas for the Runa sidebar</li>
            <li>Meeting recap — Tuesday</li>
          </ul>
        </div>
      </div>

      <a
        href="#/chat"
        className="flex items-center justify-between rounded-xl border border-line bg-surface p-4 transition-colors hover:bg-surface-hover"
      >
        <div>
          <p className="mb-0.5 text-[14px] text-ink">Talk to Runa</p>
          <p className="text-[13px] text-muted">Ask her to plan tomorrow, or just talk.</p>
        </div>
        <span className="text-accent">→</span>
      </a>
    </div>
  )
}