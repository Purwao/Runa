import { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { CalendarEvent, NewCalendarEvent } from "../../types/calendar";
import { CALENDAR_COLORS, DEFAULT_CALENDAR_COLOR } from "../../types/calendarColors";

interface AddEventModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (event: NewCalendarEvent) => Promise<void>;
  initialEvent?: CalendarEvent | null;
  onUpdate?: (id: number, event: NewCalendarEvent) => Promise<void>;
}

const lightFieldClass =
  "w-full rounded-md border border-line bg-surface-hover px-3 py-2 text-[13px] text-ink placeholder:text-muted focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent transition-colors duration-150";
const lightFieldStyle: React.CSSProperties = {};

export function AddEventModal({ open, onClose, onAdd, initialEvent = null, onUpdate }: AddEventModalProps) {
  const [formData, setFormData] = useState<Partial<NewCalendarEvent>>({
    title: "",
    description: "",
    start_date: new Date().toISOString().split("T")[0],
    end_date: new Date().toISOString().split("T")[0],
    start_time: "",
    end_time: "",
    color: DEFAULT_CALENDAR_COLOR,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const closeTimeoutRef = useRef<NodeJS.Timeout | undefined>(undefined);

  // Handle animation states
  useEffect(() => {
    if (open) {
      setIsVisible(true);
      setIsClosing(false);
      // Reset form when opening
      const today = new Date().toISOString().split("T")[0];
      setFormData(initialEvent ? { ...initialEvent } : {
        title: "", description: "", start_date: today, end_date: today,
        start_time: "", end_time: "", color: DEFAULT_CALENDAR_COLOR,
      });
      setError(null);
      document.body.style.overflow = 'hidden';
    } else {
      setIsClosing(true);
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = setTimeout(() => {
        setIsVisible(false);
        document.body.style.overflow = 'unset';
      }, 200);
    }

    return () => {
      clearTimeout(closeTimeoutRef.current);
      document.body.style.overflow = 'unset';
    };
  }, [open, initialEvent]);

  // Handle escape key
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        handleClose();
      }
    };

    document.addEventListener('keydown', handleEscape);
    return () => document.removeEventListener('keydown', handleEscape);
  }, [open]);

  const handleClose = () => {
    if (submitting) return;
    setIsClosing(true);
    clearTimeout(closeTimeoutRef.current);
    closeTimeoutRef.current = setTimeout(() => {
      onClose();
    }, 200);
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      handleClose();
    }
  };

  if (!open && !isVisible) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.title?.trim()) {
      setError("Title is required");
      return;
    }

    if (!formData.start_date) {
      setError("Start date is required");
      return;
    }

    if (!formData.end_date) {
      setError("End date is required");
      return;
    }

    if (formData.end_date < formData.start_date) {
      setError("End date cannot be before start date");
      return;
    }

    if (formData.start_date === formData.end_date && formData.start_time && formData.end_time && formData.end_time < formData.start_time) {
      setError("End time must be after start time");
      return;
    }

    try {
      setSubmitting(true);
      const eventData: NewCalendarEvent = {
        title: formData.title.trim(),
        description: formData.description?.trim() || "",
        start_date: formData.start_date,
        end_date: formData.end_date,
        start_time: formData.start_time || null,
        end_time: formData.end_time || null,
        color: formData.color || DEFAULT_CALENDAR_COLOR,
        source: "runa",
      };
      if (initialEvent && onUpdate) await onUpdate(initialEvent.id, eventData);
      else await onAdd(eventData);
      
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to add event");
    } finally {
      setSubmitting(false);
    }
  };

  // Helper to set date to today
  const setToToday = (field: 'start_date' | 'end_date') => {
    const today = new Date().toISOString().split("T")[0];
    setFormData(prev => ({
      ...prev,
      [field]: today,
      // If end date is being set and it's before start date, adjust it
      ...(field === 'start_date' && prev.end_date && prev.end_date < today ? {
        end_date: today
      } : {})
    }));
  };

  return (
    <div 
      className={`
        fixed inset-0 z-[9999] flex items-center justify-center
        transition-opacity duration-150 ease-out
        ${isClosing ? 'opacity-0' : 'opacity-100'}
      `}
      style={{ 
        backgroundColor: 'color-mix(in srgb, var(--ink) 50%, transparent)'
      }}
      onClick={handleBackdropClick}
    >
      <div 
        className={`
          w-full max-w-lg rounded-lg border border-border-strong bg-surface p-5
          transition-opacity duration-150 ease-out
          ${isClosing 
            ? 'opacity-0'
            : 'opacity-100'
          }
        `}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-[18px] font-medium tracking-[-0.02em] text-ink animate-in fade-in duration-150">
            {initialEvent ? "Edit event" : "Add event"}
          </h2>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="rounded-md p-1.5 text-muted hover:bg-surface-hover hover:text-ink transition-colors duration-150 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title - Row 1 */}
          <div className="animate-in fade-in duration-150">
            <label className="block text-[13px] font-medium text-ink mb-1.5">
              Title
            </label>
            <input
              type="text"
              value={formData.title || ""}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, title: e.target.value }))
              }
              className={lightFieldClass}
              style={lightFieldStyle}
              placeholder="Event title"
              required
              autoFocus
              disabled={submitting}
            />
          </div>

          {/* Description - Row 2 */}
          <div className="animate-in fade-in duration-150">
            <label className="block text-[13px] font-medium text-ink mb-1.5">
              Description <span className="text-muted font-normal">(optional)</span>
            </label>
            <textarea
              value={formData.description || ""}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, description: e.target.value }))
              }
              className={`${lightFieldClass} resize-none`}
              style={lightFieldStyle}
              placeholder="Add details..."
              rows={2}
              disabled={submitting}
            />
          </div>

          {/* Date Range - Row 3 (Start & End side by side) */}
          <div className="grid grid-cols-2 gap-3 animate-in fade-in duration-150">
            {/* Start Date */}
            <div>
              <label className="block text-[13px] font-medium text-ink mb-1.5">
                Start
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={formData.start_date || ""}
                  onChange={(e) =>
                    setFormData((prev) => ({ 
                      ...prev, 
                      start_date: e.target.value,
                      // If end date is before new start date, update it
                      end_date: prev.end_date && prev.end_date < e.target.value 
                        ? e.target.value 
                        : prev.end_date
                    }))
                  }
                  className={`flex-1 ${lightFieldClass}`}
                  style={lightFieldStyle}
                  required
                  disabled={submitting}
                />
                <button
                  type="button"
                  onClick={() => setToToday('start_date')}
                  disabled={submitting}
                  className="shrink-0 text-xs text-accent hover:text-accent/80 transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  Set today
                </button>
              </div>
            </div>

            {/* End Date */}
            <div>
              <label className="block text-[13px] font-medium text-ink mb-1.5">
                End
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  value={formData.end_date || ""}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, end_date: e.target.value }))
                  }
                  className={`flex-1 ${lightFieldClass}`}
                  style={lightFieldStyle}
                  required
                  min={formData.start_date}
                  disabled={submitting}
                />
                <button
                  type="button"
                  onClick={() => setToToday('end_date')}
                  disabled={submitting}
                  className="shrink-0 text-xs text-accent hover:text-accent/80 transition-colors whitespace-nowrap disabled:opacity-50"
                >
                  Set today
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-[12px] font-medium text-ink">Start time <span className="text-muted font-normal">(optional)</span>
              <input type="time" value={formData.start_time || ""} onChange={(e) => setFormData((prev) => ({ ...prev, start_time: e.target.value }))} className={`${lightFieldClass} mt-1`} disabled={submitting} />
            </label>
            <label className="block text-[12px] font-medium text-ink">End time <span className="text-muted font-normal">(optional)</span>
              <input type="time" value={formData.end_time || ""} onChange={(e) => setFormData((prev) => ({ ...prev, end_time: e.target.value }))} className={`${lightFieldClass} mt-1`} disabled={submitting} />
            </label>
          </div>

          {/* Color Picker - Row 4 */}
          <div className="animate-in fade-in duration-150">
            <label className="block text-[13px] font-medium text-ink mb-2">
              Color
            </label>
            <div className="flex gap-2 flex-wrap">
              {CALENDAR_COLORS.map(({ name, value: color }) => (
                <button
                  key={color}
                  aria-label={`${name} event color`}
                  title={name}
                  type="button"
                  onClick={() => setFormData((prev) => ({ ...prev, color }))}
                  disabled={submitting}
                  className={`
                    h-7 w-7 rounded-full border-2 transition-all duration-200
                    ${formData.color === color
                      ? "border-ink scale-110 ring-2 ring-accent/20"
                      : "border-transparent hover:scale-110"
                    }
                    ${submitting ? 'opacity-50 cursor-not-allowed' : ''}
                  `}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="rounded-md border border-red-500/30 bg-red-500/10 px-3 py-2 text-[13px] text-red-500 animate-in fade-in duration-150">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-2 animate-in fade-in duration-150">
            <button
              type="button"
              onClick={handleClose}
              disabled={submitting}
              className="flex-1 rounded-lg border border-line px-4 py-2 text-sm text-ink hover:bg-surface-hover transition-all duration-150 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 rounded-lg bg-accent px-4 py-2 text-sm text-white hover:opacity-90 transition-all duration-150 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
            >
              {submitting ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Adding...
                </span>
              ) : (
                initialEvent ? "Save changes" : "Add Event"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
