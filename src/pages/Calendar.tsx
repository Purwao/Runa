import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import type { CalendarEvent, NewCalendarEvent } from "../types/calendar";
import { AddEventModal } from "../components/Calendar/AddEventModal";
import { normalizeStoredCalendarDate } from "../utils/calendarDates";

const pad = (n: number) => String(n).padStart(2, "0");
const displayTime = (value?: string | null) => value ? new Date(`2000-01-01T${value}`).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "";

function getReadableTextColor(hex?: string | null): string {
  if (!hex) return "#fff";
  const value = hex.trim().replace(/^#/, "");
  const expanded = value.length === 3 ? value.split("").map((part) => part + part).join("") : value;
  if (!/^[\da-f]{6}$/i.test(expanded)) return "#fff";
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(expanded.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5 ? "var(--ink)" : "#fff";
}

function eventStyle(color?: string): CSSProperties {
  return {
    "--event-color": color || "var(--ink)",
    "--event-text-color": getReadableTextColor(color),
  } as CSSProperties;
}

export function Calendar() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [loading, setLoading] = useState(true);

  // Current view state
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Load events from database
  async function loadEvents() {
    try {
      setLoading(true);
      const data = (await window.RunaAPI.calendar.getEvents()).map(event => ({
        ...event,
        start_date: normalizeStoredCalendarDate(event.start_date),
        end_date: normalizeStoredCalendarDate(event.end_date),
      }));
      console.log(data);
      setEvents(data);
    } catch (error) {
      console.error("Failed to load events:", error);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadEvents();
  }, []);

  // Navigation functions
  const goToPrevMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));
  };

  const goToNextMonth = () => {
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  };

  const goToToday = () => {
    setViewDate(new Date());
  };

  // Get current month/year from viewDate
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const today = new Date();
  const todayNum = today.getDate();
  const todayMonth = today.getMonth();
  const todayYear = today.getFullYear();

  const monthLabel = viewDate.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // Calculate calendar grid
  const totalDays = new Date(year, month + 1, 0).getDate();
  const leadingBlanks = (new Date(year, month, 1).getDay() + 6) % 7;
  const trailingBlanks = (7 - ((leadingBlanks + totalDays) % 7)) % 7;

  const cells: (number | null)[] = [
    ...Array(leadingBlanks).fill(null),
    ...Array.from({ length: totalDays }, (_, i) => i + 1),
    ...Array(trailingBlanks).fill(null),
  ];

  // Format date for comparison
  function formatDate(day: number): string {
    return `${year}-${pad(month + 1)}-${pad(day)}`;
  }

  // Check if a date is today
  function isToday(day: number): boolean {
    return day === todayNum && month === todayMonth && year === todayYear;
  }

  // ✅ FIX: Check if an event occurs on a specific date
  function isEventOnDate(event: CalendarEvent, dateStr: string): boolean {
    return dateStr >= event.start_date && dateStr <= event.end_date;
  }

  // ✅ FIX: Get events for a specific day (including multi-day events)
  function eventsForDay(day: number) {
    const dateStr = formatDate(day);
    return events.filter((e) => isEventOnDate(e, dateStr));
  }

  // Handle adding a new event
  const handleAddEvent = async (eventData: NewCalendarEvent) => {
    if (!window.RunaAPI?.calendar?.addEvent) {
      console.error("Calendar API not available yet!");
      return;
    }

    try {
      const newEvent = await window.RunaAPI.calendar.addEvent(eventData);
      setEvents((prev) => [...prev, newEvent]);
      setShowAddEvent(false);
    } catch (error) {
      console.error("Failed to add event:", error);
      throw error;
    }
  };

  // Handle deleting an event
  const handleDeleteEvent = async (id: number) => {
    try {
      await window.RunaAPI.calendar.deleteEvent(id);
      setEvents((prev) => prev.filter((item) => item.id !== id));
    } catch (error) {
      console.error("Failed to delete event:", error);
    }
  };

  const handleUpdateEvent = async (id: number, eventData: NewCalendarEvent) => {
    const updated = await window.RunaAPI.calendar.updateEvent(id, eventData);
    setEvents((current) => current.map((item) => item.id === id ? updated : item));
    setEditingEvent(null);
    setShowAddEvent(false);
  };

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-muted">Loading calendar...</div>
      </div>
    );
  }

  return (
      <div className="calendar-page">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-serif text-[26px] font-normal text-ink">
            {monthLabel}
          </h1>
          <p className="text-[13px] text-muted">Your month, laid out at a glance</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            className="calendar-secondary-button rounded-lg border border-border-strong bg-surface px-3 py-2 text-sm text-ink transition-colors"
            onClick={() => { setEditingEvent(null); setShowAddEvent(true); }}
          >
            + Add Event
          </button>

          <button
            className="calendar-nav-button rounded-lg border border-border-strong bg-surface p-1.5 text-ink transition-colors"
            onClick={goToPrevMonth}
          >
            <ChevronLeft size={16} />
          </button>

          <button
            className="calendar-nav-button rounded-lg border border-border-strong bg-surface p-1.5 text-ink transition-colors"
            onClick={goToToday}
          >
            <span className="text-xs px-1">Today</span>
          </button>

          <button
            className="calendar-nav-button rounded-lg border border-border-strong bg-surface p-1.5 text-ink transition-colors"
            onClick={goToNextMonth}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="calendar-layout">
        {/* Calendar Grid */}
        <div className="calendar-month-grid rounded-lg border border-line bg-surface p-3">
          {/* Weekday Headers */}
          <div className="mb-0 grid grid-cols-7 border-b border-line py-2 text-center text-[11px] font-medium uppercase tracking-wide text-muted">
            {weekdays.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          {/* Calendar Days */}
          <div className="calendar-days grid grid-cols-7 gap-px overflow-hidden rounded-md border border-line bg-line">
            {cells.map((cell, i) => {
              if (cell === null)
                return <div key={i} className="calendar-day-cell bg-surface" />;

              const dayEvents = eventsForDay(cell);
              const isTodayDate = isToday(cell);
              const dateStr = formatDate(cell);

              return (
                <div
                  key={i}
                  className={`
                    calendar-day-cell flex flex-col p-1.5 text-[13px]
                    cursor-pointer transition-colors
                    ${isTodayDate ? "calendar-day-today" : "hover:bg-surface-hover"}
                    ${selectedDate === dateStr ? "calendar-day-selected" : ""}
                  `}
                  onClick={() => setSelectedDate(dateStr)}
                >
                  <div className="calendar-day-heading">
                    <span
                      className={
                        isTodayDate ? "font-semibold text-accent" : "text-ink"
                      }
                    >
                      {cell}
                    </span>
                  </div>

                  <div className="calendar-event-stack">
                    {dayEvents.slice(0, 3).map((e) => (
                      <div
                        key={e.id}
                        className="calendar-event-bar"
                        style={eventStyle(e.color)}
                        title={`${e.title}${e.end_date !== e.start_date ? ` (${e.start_date} - ${e.end_date})` : ""}`}
                      >
                          {e.start_time && <span className="mr-1 tabular-nums">{displayTime(e.start_time)}</span>}{e.title}
                        {e.end_date !== e.start_date && (
                          <span className="text-[8px] opacity-60 ml-1">↕</span>
                        )}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-[10px] text-muted text-center">
                        +{dayEvents.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming Events Sidebar */}
        <div className="upcoming-panel rounded-xl border border-line bg-surface p-4">
          <div className="mb-3 flex min-w-0 items-center justify-between gap-2">
            <p className="text-[13px] text-muted">Upcoming</p>
            {selectedDate && (
              <button
                className="text-[11px] text-ink hover:underline"
                onClick={() => setSelectedDate(null)}
              >
                Clear filter
              </button>
            )}
          </div>

          <div className="upcoming-list flex min-w-0 flex-col gap-2 custom-scrollbar">
            {events
              .filter((e) => {
                if (!selectedDate) return true;
                return isEventOnDate(e, selectedDate);
              })
              .slice()
              .sort((a, b) => {
                if (a.start_date !== b.start_date) {
                  return a.start_date.localeCompare(b.start_date);
                }
                return 0;
              })
              .map((e) => (
                <div
                  key={e.id}
                  className="upcoming-event group min-w-0 rounded-lg p-2 transition-colors"
                  style={eventStyle(e.color)}
                >
                  <div className="upcoming-title-row">
                    <span className="upcoming-event-dot" />
                    <p className="upcoming-event-title">{e.title}</p>
                    <p className="upcoming-event-date">
                        {new Date(
                          e.start_date + "T00:00:00",
                        ).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })}
                        {e.end_date !== e.start_date &&
                          ` - ${new Date(
                            e.end_date + "T00:00:00",
                          ).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}`}
                        {e.start_time && ` · ${displayTime(e.start_time)}${e.end_time ? `–${displayTime(e.end_time)}` : ''}`}
                      </p>
                  </div>
                  <p className="upcoming-event-description">{e.description || ""}</p>
                  <div className="upcoming-event-actions">
                    <button onClick={() => { setEditingEvent(e); setShowAddEvent(true); }}>Edit</button>
                    <button onClick={() => handleDeleteEvent(e.id)}>Delete</button>
                  </div>
                </div>
              ))}

            {events.filter(
              (e) => !selectedDate || isEventOnDate(e, selectedDate),
            ).length === 0 && (
              <div className="text-center text-muted text-sm py-8">
                {selectedDate ? (
                  <>No events on this day</>
                ) : (
                  <>No upcoming events</>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Add Event Modal */}
      <AddEventModal
        open={showAddEvent}
        onClose={() => setShowAddEvent(false)}
        onAdd={handleAddEvent}
        initialEvent={editingEvent}
        onUpdate={handleUpdateEvent}
      />
    </div>
  );
}
