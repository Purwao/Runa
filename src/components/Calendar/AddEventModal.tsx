import { useEffect, useState } from "react";
import { X } from "lucide-react";

interface AddEventModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (event: {
    title: string;
    date: string;
    time: string;
    description: string;
    source: "user" | "runa";
  }) => void;
}

export function AddEventModal({ open, onClose, onAdd }: AddEventModalProps) {
  const [visible, setVisible] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (open) {
      setVisible(true);
    }
  }, [open]);

  const closeModal = () => {
    setVisible(false);
    setTimeout(() => {
      onClose();
    }, 200);
  };

  const submit = () => {
    if (!title || !date) return;

    onAdd({
      title,
      date,
      time,
      description,
      source: "user",
    });

    setTitle("");
    setDate("");
    setTime("");
    setDescription("");

    closeModal();
  };

  if (!open && !visible) return null;

  return (
    <div
      className={`
        fixed inset-0 z-50
        flex items-center justify-center
        backdrop-blur-sm
        transition-opacity duration-200
        ${visible ? "opacity-100 bg-black/20" : "opacity-0 bg-black/0"}
      `}
    >
      <div
        className={`
          w-[400px] rounded-xl
          border border-line bg-surface
          p-5
          transition-all duration-200 ease-out
          ${
            visible
              ? "opacity-100 scale-100 translate-y-0"
              : "opacity-0 scale-95 translate-y-4"
          }
        `}
      >
        {/* HEADER */}
        <div className="flex items-center justify-between">
          <h2 className="text-lg text-ink">Add Event</h2>
          <button
            onClick={closeModal}
            className="text-muted hover:text-ink"
          >
            <X size={18} />
          </button>
        </div>

        {/* FORM */}
        <div className="mt-5 flex flex-col gap-3">
          <input
            className="rounded-lg border border-line bg-transparent p-2 text-sm"
            placeholder="Event title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <input
            type="date"
            className="rounded-lg border border-line bg-transparent p-2 text-sm"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />

          <input
            type="time"
            className="rounded-lg border border-line bg-transparent p-2 text-sm"
            value={time}
            onChange={(e) => setTime(e.target.value)}
          />

          <textarea
            className="rounded-lg border border-line bg-transparent p-2 text-sm"
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <button
            onClick={submit}
            className="mt-2 rounded-lg bg-accent px-4 py-2 text-sm text-white hover:opacity-90"
          >
            Save Event
          </button>
        </div>
      </div>
    </div>
  );
}