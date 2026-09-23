import { useEffect, useState, useMemo } from "react";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckSquare,
  Clock,
  MessageCircle,
  RefreshCcw,
  Sparkles,
} from "lucide-react";
import type { CalendarEvent } from "../types/calendar";
import type { Journal as JournalType, Note } from "../types/journal";
import { useQuote } from "../hooks/useQuote";

const pad = (n: number) => String(n).padStart(2, "0");

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function useRunaAPI() {
  if (typeof window === "undefined") return null;
  const api = (window as any).RunaAPI;
  if (!api) {
    console.warn("RunaAPI not available");
    return null;
  }
  return api;
}

// ------------------------------------------------------------
// Dashboard data hook
// ------------------------------------------------------------
function useDashboardData() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [journals, setJournals] = useState<JournalType[]>([]);
  const [recentNotes, setRecentNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const api = useRunaAPI();
    if (!api) {
      setLoading(false);
      return;
    }

    const load = async () => {
      try {
        setLoading(true);

        try {
          const evs = await api.calendar.getEvents();
          setEvents(evs);
        } catch (e) {
          console.warn("Failed to load calendar events:", e);
        }

        try {
          const jnls: JournalType[] = await api.journal.getJournals();
          setJournals(jnls);

          const noteArrays = await Promise.all(
            jnls.map((j) => api.journal.getNotes(j.id).catch(() => [])),
          );
          const allNotes: Note[] = noteArrays.flat();

          const sorted = allNotes
            .slice()
            .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
            .slice(0, 4);

          setRecentNotes(sorted);
        } catch (e) {
          console.warn("Failed to load journal data:", e);
        }
      } finally {
        setLoading(false);
      }
    };

    load();
  }, []);

  return { events, journals, recentNotes, loading };
}

// ------------------------------------------------------------
// Helpers
// ------------------------------------------------------------
function getTodayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function getEventOccursOn(event: CalendarEvent, dateStr: string): boolean {
  return dateStr >= event.start_date && dateStr <= event.end_date;
}

function formatEventDate(startDate: string, endDate: string): string {
  const start = new Date(startDate + "T00:00:00");
  if (startDate === endDate) {
    return start.toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
    });
  }
  const end = new Date(endDate + "T00:00:00");
  return `${start.toLocaleDateString("en-US", { month: "short", day: "numeric" })} – ${end.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

function relativeDay(dateStr: string): string {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr + "T00:00:00");
  const diff = Math.round(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  );
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff > 1 && diff <= 6) {
    return target.toLocaleDateString("en-US", { weekday: "long" });
  }
  return target.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

// ------------------------------------------------------------
// Primitives
// ------------------------------------------------------------
function SectionCard({
  title,
  href,
  icon,
  children,
  isEmpty,
  emptyMessage,
  emptyIcon,
}: {
  title: string;
  href: string;
  icon: React.ReactNode;
  children: React.ReactNode;
  isEmpty?: boolean;
  emptyMessage?: string;
  emptyIcon?: React.ReactNode;
}) {
  return (
    <section className="group/card flex h-full flex-col rounded-2xl border border-line bg-surface/60 backdrop-blur-sm transition-colors hover:border-line/80">
      <header className="flex items-center justify-between border-b border-line/60 px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-soft text-accent">
            {icon}
          </span>
          <h2 className="text-[13px] font-medium tracking-wide text-ink">
            {title}
          </h2>
        </div>
        <a
          href={href}
          className="flex items-center gap-0.5 text-[11px] text-muted transition-colors hover:text-accent"
        >
          View all
          <ArrowRight
            size={12}
            className="transition-transform group-hover/card:translate-x-0.5"
          />
        </a>
      </header>

      <div className="flex-1 px-5 py-4">
        {isEmpty ? (
          <div className="flex flex-col items-center justify-center py-6 text-center">
            {emptyIcon && (
              <span className="mb-2 text-muted opacity-40">{emptyIcon}</span>
            )}
            <p className="text-[12px] italic text-muted">
              {emptyMessage ?? "Nothing here yet."}
            </p>
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
}

function StatBlock({
  label,
  value,
  hint,
  icon,
  accent = false,
}: {
  label: string;
  value: number | string;
  hint?: string;
  icon: React.ReactNode;
  accent?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 px-4 py-3.5">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          accent ? "bg-accent/10 text-accent" : "bg-surface-hover text-muted"
        }`}
      >
        {icon}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-[10.5px] uppercase tracking-wider text-muted">
          {label}
        </p>
        {hint && (
          <p className="mt-0.5 truncate text-[11.5px] text-muted/80">
            {hint}
          </p>
        )}
      </div>

      <p className="shrink-0 font-serif text-[24px] leading-none text-ink">
        {value}
      </p>
    </div>
  );
}

function EventRow({ event }: { event: CalendarEvent }) {
  const color = event.color || "#6C63FF";
  return (
    <li className="group -mx-2 flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-hover/50">
      <span
        className="mt-1.5 h-2 w-2 shrink-0 rounded-full ring-2 ring-offset-2 ring-offset-surface"
        style={{ backgroundColor: color, boxShadow: `0 0 0 3px ${color}22` }}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] leading-snug text-ink">
          {event.title}
        </p>
        {event.description && (
          <p className="mt-0.5 truncate text-[11.5px] text-muted">
            {event.description}
          </p>
        )}
      </div>
      <span className="shrink-0 whitespace-nowrap text-[10.5px] font-medium uppercase tracking-wide text-muted">
        {formatEventDate(event.start_date, event.end_date)}
      </span>
    </li>
  );
}

// ------------------------------------------------------------
// Quote panel
// ------------------------------------------------------------
function QuotePanel({
  quote,
  source,
  loading,
  onRefresh,
}: {
  quote: { quote: string; author: string } | null;
  source: "network" | "cache" | "fallback";
  loading: boolean;
  onRefresh: () => void;
}) {
  return (
    <div className="group relative h-full overflow-hidden rounded-2xl border border-line bg-surface/40 px-6 py-5 backdrop-blur-sm transition-colors hover:border-line/80">
      <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-warm/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-12 -left-6 h-28 w-28 rounded-full bg-accent/8 blur-3xl" />

      <div className="relative flex h-full items-start gap-4">
        <span
          aria-hidden
          className="select-none font-serif text-[48px] leading-none text-accent/30"
          style={{ marginTop: "-10px" }}
        >
          &ldquo;
        </span>

        <div className="flex min-w-0 flex-1 flex-col">
          {loading && !quote ? (
            <div className="space-y-2.5 pt-1">
              <div className="h-4 w-5/6 animate-pulse rounded bg-surface-hover" />
              <div className="h-4 w-3/5 animate-pulse rounded bg-surface-hover" />
              <div className="mt-3 h-3 w-24 animate-pulse rounded bg-surface-hover" />
            </div>
          ) : (
            <>
              <p className="font-serif text-[17px] italic leading-relaxed text-ink/90">
                {quote?.quote}
              </p>

              <div className="mt-auto flex items-center gap-2 pt-4">
                <span className="h-px w-6 bg-accent/40" />
                <p className="text-[12px] text-muted">
                  {quote?.author}
                  {source === "fallback" && (
                    <span className="ml-2 text-[10px] opacity-60">
                      (offline)
                    </span>
                  )}
                </p>
              </div>
            </>
          )}
        </div>

        <button
          onClick={onRefresh}
          disabled={loading}
          title="Another word"
          aria-label="Refresh quote"
          className="shrink-0 rounded-lg p-2 text-muted opacity-0 transition-all hover:bg-surface-hover hover:text-accent group-hover:opacity-100 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <RefreshCcw
            size={14}
            className={
              loading
                ? "animate-spin"
                : "transition-transform group-hover:rotate-180"
            }
          />
        </button>
      </div>
    </div>
  );
}

// ------------------------------------------------------------
// Stats panel — three stat blocks stacked in one card
// ------------------------------------------------------------
function StatsPanel({
  todayCount,
  todayHint,
  upcomingCount,
  upcomingHint,
  totalNotes,
  journalCount,
}: {
  todayCount: number;
  todayHint: string;
  upcomingCount: number;
  upcomingHint: string;
  totalNotes: number;
  journalCount: number;
}) {
  return (
    <div className="h-full overflow-hidden rounded-2xl border border-line bg-surface/60 backdrop-blur-sm transition-colors hover:border-line/80">
      <div className="flex h-full flex-col divide-y divide-line/60">
        <StatBlock
          label="Today"
          value={todayCount}
          hint={todayHint}
          icon={<CalendarDays size={16} />}
          accent={todayCount > 0}
        />
        <StatBlock
          label="Next 7 days"
          value={upcomingCount}
          hint={upcomingHint}
          icon={<Clock size={16} />}
        />
        <StatBlock
          label="Notes"
          value={totalNotes}
          hint={`${journalCount} journal${journalCount !== 1 ? "s" : ""}`}
          icon={<BookOpen size={16} />}
        />
      </div>
    </div>
  );
}

// ------------------------------------------------------------
// Main Home component
// ------------------------------------------------------------
export function Home() {
  const { events, journals, recentNotes, loading } = useDashboardData();
  const {
    quote,
    source,
    loading: quoteLoading,
    refresh: refreshQuote,
  } = useQuote();

  const todayStr = getTodayStr();

  const todayEvents = useMemo(
    () => events.filter((e) => getEventOccursOn(e, todayStr)),
    [events, todayStr],
  );

  const upcomingEvents = useMemo(() => {
    const today = new Date();
    const in7 = new Date(today);
    in7.setDate(in7.getDate() + 7);
    const endStr = `${in7.getFullYear()}-${pad(in7.getMonth() + 1)}-${pad(in7.getDate())}`;

    return events
      .filter((e) => e.start_date > todayStr && e.start_date <= endStr)
      .sort((a, b) => a.start_date.localeCompare(b.start_date))
      .slice(0, 4);
  }, [events, todayStr]);

  const totalNotes = journals.reduce((sum, j) => sum + j.note_count, 0);

  // Loading state
  if (loading) {
    return (
      <div className="w-full">
        <div className="mb-3.5 h-[150px] animate-pulse rounded-2xl border border-line bg-surface/40" />
        <div className="mb-5 grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,1fr)]">
          <div className="h-[180px] animate-pulse rounded-2xl border border-line bg-surface/40" />
          <div className="h-[180px] animate-pulse rounded-2xl border border-line bg-surface/40" />
        </div>
        <div className="mb-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-[220px] animate-pulse rounded-2xl border border-line bg-surface/40"
            />
          ))}
        </div>
        <div className="mb-3.5 h-[200px] animate-pulse rounded-2xl border border-line bg-surface/40" />
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-[80px] animate-pulse rounded-2xl border border-line bg-surface/40"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="w-full">
      {/* 1. Hero — full width */}
      <div className="relative mb-3.5 overflow-hidden rounded-2xl border border-line bg-gradient-to-br from-accent-soft/60 via-surface/40 to-surface/10 px-6 py-6">
        <div className="pointer-events-none absolute -right-8 -top-10 h-40 w-40 rounded-full bg-accent/10 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-12 right-20 h-32 w-32 rounded-full bg-warm/10 blur-3xl" />

        <div className="relative flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="mb-1.5 font-serif text-[28px] font-normal leading-tight text-ink">
              {greeting()}
            </h1>
            <p className="text-[13.5px] text-muted">
              {new Date().toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
                year: "numeric",
              })}
            </p>
            {todayEvents.length > 0 ? (
              <p className="mt-3 flex items-center gap-2 text-[13px] text-ink/80">
                <Sparkles size={14} className="text-accent" />
                You have{" "}
                <span className="font-medium text-accent">
                  {todayEvents.length} event
                  {todayEvents.length !== 1 ? "s" : ""}
                </span>{" "}
                today.
              </p>
            ) : (
              <p className="mt-3 flex items-center gap-2 text-[13px] text-muted">
                <Sparkles size={14} className="text-accent/70" />
                A "clear" day ahead — a rare gift.
              </p>
            )}
          </div>

          <a
            href="#/chat"
            className="group hidden shrink-0 items-center gap-2 rounded-xl border border-accent/30 bg-accent px-4 py-2.5 text-[13px] font-medium text-white shadow-sm transition-all hover:shadow-md hover:brightness-105 sm:flex"
          >
            <MessageCircle size={15} />
            Talk to Runa
            <ArrowRight
              size={14}
              className="transition-transform group-hover:translate-x-0.5"
            />
          </a>
        </div>
      </div>

      {/* 2. Quote + Stats — proportional 60/40 */}
      <div className="mb-5 grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1.6fr)_minmax(260px,1fr)]">
        <QuotePanel
          quote={quote}
          source={source}
          loading={quoteLoading}
          onRefresh={refreshQuote}
        />
        <StatsPanel
          todayCount={todayEvents.length}
          todayHint={
            todayEvents.length > 0
              ? todayEvents[0].title
              : "Nothing scheduled"
          }
          upcomingCount={upcomingEvents.length}
          upcomingHint={
            upcomingEvents.length > 0
              ? `Next: ${upcomingEvents[0].title}`
              : "All clear"
          }
          totalNotes={totalNotes}
          journalCount={journals.length}
        />
      </div>

      {/* 3. Schedule — two equal cards */}
      <div className="mb-3.5 grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        <SectionCard
          title="Today's schedule"
          href="#/calendar"
          icon={<CalendarDays size={14} />}
          isEmpty={todayEvents.length === 0}
          emptyMessage="No events scheduled today."
          emptyIcon={<CalendarDays size={22} />}
        >
          <ul className="space-y-0.5">
            {todayEvents.map((e) => (
              <EventRow key={e.id} event={e} />
            ))}
          </ul>
        </SectionCard>

        <SectionCard
          title="Upcoming this week"
          href="#/calendar"
          icon={<Clock size={14} />}
          isEmpty={upcomingEvents.length === 0}
          emptyMessage="Nothing coming up this week."
          emptyIcon={<Clock size={22} />}
        >
          <ul className="space-y-0.5">
            {upcomingEvents.map((e) => {
              const color = e.color || "#6C63FF";
              return (
                <li
                  key={e.id}
                  className="group -mx-2 flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-surface-hover/50"
                >
                  <span
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: color,
                      boxShadow: `0 0 0 3px ${color}22`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[13.5px] leading-snug text-ink mb-1">
                      {e.title}
                    </p>
                    <p className="truncate text-[11.5px] leading-snug text-muted">
                      {e.description}
                    </p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-[10.5px] font-medium uppercase tracking-wide text-muted">
                    {relativeDay(e.start_date)}
                  </span>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      </div>

      {/* 4. Recent notes — full width */}
      <div className="mb-3.5">
        <SectionCard
          title="Recent notes"
          href="#/journal"
          icon={<BookOpen size={14} />}
          isEmpty={recentNotes.length === 0}
          emptyMessage="No notes yet — begin writing in your journal."
          emptyIcon={<BookOpen size={22} />}
        >
          <ul className="divide-y divide-line/60">
            {recentNotes.map((note) => (
              <li
                key={note.id}
                className="group -mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-hover/50"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] text-ink">
                    {note.title}
                  </p>
                  {note.content && (
                    <p className="mt-0.5 line-clamp-1 text-[11.5px] text-muted">
                      {note.content}
                    </p>
                  )}
                </div>
                <span className="shrink-0 whitespace-nowrap text-[10.5px] font-medium uppercase tracking-wide text-muted">
                  {new Date(note.updated_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                  })}
                </span>
              </li>
            ))}
          </ul>
        </SectionCard>
      </div>

      {/* 5. Quick actions — two across */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <a
          href="#/chat"
          className="group flex items-center justify-between rounded-2xl border border-line bg-surface/60 p-4 backdrop-blur-sm transition-all hover:border-accent/40 hover:bg-surface-hover/40"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent transition-transform group-hover:scale-105">
              <MessageCircle size={17} />
            </span>
            <div>
              <p className="text-[14px] font-medium text-ink">Talk to Runa</p>
              <p className="text-[12px] text-muted">
                Ask her to plan tomorrow, or just talk.
              </p>
            </div>
          </div>
          <ArrowRight
            size={16}
            className="text-muted transition-all group-hover:translate-x-0.5 group-hover:text-accent"
          />
        </a>

        <a
          href="#/calendar"
          className="group flex items-center justify-between rounded-2xl border border-line bg-surface/60 p-4 backdrop-blur-sm transition-all hover:border-accent/40 hover:bg-surface-hover/40"
        >
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-surface-hover text-muted transition-transform group-hover:scale-105 group-hover:bg-accent-soft group-hover:text-accent">
              <CheckSquare size={17} />
            </span>
            <div>
              <p className="text-[14px] font-medium text-ink">Tasks</p>
              <p className="text-[12px] text-muted">
                See what's on your plate today.
              </p>
            </div>
          </div>
          <ArrowRight
            size={16}
            className="text-muted transition-all group-hover:translate-x-0.5 group-hover:text-accent"
          />
        </a>
      </div>
    </div>
  );
}