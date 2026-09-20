import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState, useMemo } from "react";
import type { CalendarEvent, NewCalendarEvent } from "../types/calendar";
import { AddEventModal } from "../components/Calendar/AddEventModal";

const pad = (n: number) => String(n).padStart(2, "0");

export function Calendar() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [showAddEvent, setShowAddEvent] = useState(false);
  const [loading, setLoading] = useState(true);

  // Current view state
  const [viewDate, setViewDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Load events from database
  async function loadEvents() {
    try {
      setLoading(true);
      const data = await window.RunaAPI.calendar.getEvents();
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

  // Get events for the current month
  const monthEvents = useMemo(() => {
    const startDate = `${year}-${pad(month + 1)}-01`;
    const endDate = `${year}-${pad(month + 1)}-${pad(totalDays)}`;
    return events.filter(
      (e) => e.start_date <= endDate && e.end_date >= startDate,
    );
  }, [events, year, month, totalDays]);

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

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-muted">Loading calendar...</div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-serif text-[26px] font-normal text-ink">
            {monthLabel}
          </h1>
          <p className="text-[14px] text-muted">
            {monthEvents.length} event{monthEvents.length !== 1 ? "s" : ""} this
            month
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            className="rounded-lg bg-accent px-3 py-2 text-sm text-white hover:opacity-90 transition-opacity"
            onClick={() => setShowAddEvent(true)}
          >
            + Add Event
          </button>

          <button
            className="rounded-lg border border-line p-1.5 text-muted hover:bg-surface-hover transition-colors"
            onClick={goToPrevMonth}
          >
            <ChevronLeft size={16} />
          </button>

          <button
            className="rounded-lg border border-line p-1.5 text-muted hover:bg-surface-hover transition-colors"
            onClick={goToToday}
          >
            <span className="text-xs px-1">Today</span>
          </button>

          <button
            className="rounded-lg border border-line p-1.5 text-muted hover:bg-surface-hover transition-colors"
            onClick={goToNextMonth}
          >
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-[1fr_260px] gap-5">
        {/* Calendar Grid */}
        <div className="rounded-xl border border-line bg-surface p-4">
          {/* Weekday Headers */}
          <div className="mb-2 grid grid-cols-7 text-center text-[12px] font-medium text-muted">
            {weekdays.map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>

          {/* Calendar Days */}
          <div className="grid grid-cols-7 gap-1.5">
            {cells.map((cell, i) => {
              if (cell === null)
                return <div key={i} className="min-h-[74px]" />;

              const dayEvents = eventsForDay(cell);
              const isTodayDate = isToday(cell);
              const dateStr = formatDate(cell);

              return (
                <div
                  key={i}
                  className={`
                    flex min-h-[74px] flex-col rounded-lg p-1.5 text-[13px]
                    cursor-pointer transition-colors
                    ${isTodayDate ? "bg-accent-soft" : "hover:bg-surface-hover"}
                    ${selectedDate === dateStr ? "ring-2 ring-accent ring-inset" : ""}
                  `}
                  onClick={() => setSelectedDate(dateStr)}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={
                        isTodayDate ? "font-semibold text-accent" : "text-ink"
                      }
                    >
                      {cell}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] text-muted">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div className="mt-1 flex flex-col gap-0.5">
                    {dayEvents.slice(0, 3).map((e) => (
                      <div
                        key={e.id}
                        className={`
                          truncate rounded px-1 py-0.5 text-[10px] leading-relaxed
                          ${
                            e.source === "runa"
                              ? "bg-warm/20 text-warm"
                              : "bg-accent-soft text-accent"
                          }
                        `}
                        style={
                          e.color
                            ? {
                                backgroundColor: `${e.color}20`,
                                color: e.color,
                              }
                            : {}
                        }
                        title={`${e.title}${e.end_date !== e.start_date ? ` (${e.start_date} - ${e.end_date})` : ""}`}
                      >
                        {e.title}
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
        <div className="rounded-xl border border-line bg-surface p-4 min-w-xs">
          <div className="flex items-center justify-between mb-3">
            <p className="text-[13px] text-muted">Upcoming</p>
            {selectedDate && (
              <button
                className="text-[11px] text-accent hover:underline"
                onClick={() => setSelectedDate(null)}
              >
                Clear filter
              </button>
            )}
          </div>

          <div className=" flex flex-col gap-3 max-h-[400px] overflow-y-auto custom-scrollbar">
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
                  className="group flex flex-col items-start justify-between gap-2.5 p-2 rounded-lg hover:bg-surface-hover transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0 w-full flex-1">
                    <span
                      className={`
                        mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full
                        ${e.source === "runa" ? "bg-warm" : "bg-accent"}
                      `}
                      style={e.color ? { backgroundColor: e.color } : {}}
                    />
                    <div className="flex items-center justify-between w-full gap-4">
                      <p className="flex-1 min-w-0 truncate text-[14px] text-ink">
                        {e.title}
                      </p>

                      <p className="shrink-0 text-[12px] text-muted whitespace-nowrap">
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
                      </p>
                    </div>
                  </div>
                  <div className="flex justify-between w-full">
                    <div>
                      <p className="flex-1 min-w-0 truncate text-[12px] text-ink">
                        {e.description}
                      </p>
                    </div>
                    <button
                      className="text-xs text-muted hover:text-red-400 transition-colors opacity-80 group-hover:opacity-100"
                      onClick={() => handleDeleteEvent(e.id)}
                    >
                      Delete
                    </button>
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
      />
    </div>
  );
}
