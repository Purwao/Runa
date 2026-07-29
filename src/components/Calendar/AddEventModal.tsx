import { useState, useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { NewCalendarEvent } from "../../types/calendar";

interface AddEventModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (event: NewCalendarEvent) => Promise<void>;
}

// These inputs are intentionally always a white/light field (bg-white),
// regardless of the app's dark mode. Pinning colorScheme to "light" stops
// the browser from applying dark-mode native control styling (which is
// what makes typed text/date-picker icons render light-on-white and
// become unreadable), and the text/placeholder colors below are fixed
// values instead of theme tokens so they can't flip with dark mode either.
const lightFieldClass =
  "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 transition-all duration-150";
const lightFieldStyle: React.CSSProperties = { colorScheme: "light" };

export function AddEventModal({ open, onClose, onAdd }: AddEventModalProps) {
  const [formData, setFormData] = useState<Partial<NewCalendarEvent>>({
    title: "",
    description: "",
    start_date: new Date().toISOString().split("T")[0],
    end_date: new Date().toISOString().split("T")[0],
    color: "#4CAF50",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isClosing, setIsClosing] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  const closeTimeoutRef = useRef<NodeJS.Timeout>();

  // Handle animation states
  useEffect(() => {
    if (open) {
      setIsVisible(true);
      setIsClosing(false);
      // Reset form when opening
      const today = new Date().toISOString().split("T")[0];
      setFormData({
        title: "",
        description: "",
        start_date: today,
        end_date: today,
        color: "#4CAF50",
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
  }, [open]);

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

    try {
      setSubmitting(true);
      await onAdd({
        title: formData.title.trim(),
        description: formData.description?.trim() || "",
        start_date: formData.start_date,
        end_date: formData.end_date,
        color: formData.color || "#4CAF50",
        source: "runa",
      });
      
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

  const colors = [
    "#4CAF50", "#2196F3", "#FF9800", "#F44336", 
    "#9C27B0", "#00BCD4", "#FF5722", "#8BC34A"
  ];

  return (
    <div 
      className={`
        fixed inset-0 z-[9999] flex items-center justify-center
        transition-all duration-200 ease-out
        ${isClosing ? 'opacity-0' : 'opacity-100'}
      `}
      style={{ 
        backgroundColor: 'rgba(0, 0, 0, 0.4)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)'
      }}
      onClick={handleBackdropClick}
    >
      <div 
        className={`
          w-full max-w-lg rounded-xl border border-line bg-surface p-6 shadow-xl
          transition-all duration-200 ease-out
          ${isClosing 
            ? 'scale-95 opacity-0 translate-y-2' 
            : 'scale-100 opacity-100 translate-y-0'
          }
        `}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-serif text-[22px] text-ink animate-in fade-in slide-in-from-left-2 duration-200">
            Add Event
          </h2>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            className="rounded-lg p-1 text-muted hover:bg-surface-hover hover:text-ink transition-all duration-150 hover:scale-110 disabled:opacity-50"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Title - Row 1 */}
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-200 delay-75">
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
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-200 delay-100">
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
          <div className="grid grid-cols-2 gap-3 animate-in fade-in slide-in-from-bottom-2 duration-200 delay-150">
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

          {/* Color Picker - Row 4 */}
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-200 delay-200">
            <label className="block text-[13px] font-medium text-ink mb-2">
              Color
            </label>
            <div className="flex gap-2 flex-wrap">
              {colors.map((color, index) => (
                <button
                  key={color}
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
            <div className="text-sm text-red-500 bg-red-50/50 rounded-lg px-3 py-2 animate-in fade-in duration-150">
              {error}
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-2 animate-in fade-in slide-in-from-bottom-2 duration-200 delay-250">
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
                "Add Event"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}