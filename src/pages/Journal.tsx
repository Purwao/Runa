import {
  BookOpen,
  Check,
  ChevronRight,
  FileText,
  Folder,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { Journal as JournalType, Note } from "../types/journal";
import {
  filterNotes,
  formatLongDate,
  formatShortDate,
  getChecklistProgress,
  getNotePreview,
} from "../helpers/journal";

// ============================================================
// CUSTOM HOOKS
// ============================================================

function useRunaAPI() {
  if (typeof window === "undefined") return null;
  const api = (window as any).RunaAPI;
  if (!api) {
    console.warn("RunaAPI not available");
    return null;
  }
  return api;
}

function useJournals() {
  const [journals, setJournals] = useState<JournalType[]>([]);
  const [loading, setLoading] = useState(true);

  const loadJournals = async () => {
    const api = useRunaAPI();
    if (!api) return;
    try {
      setLoading(true);
      const result = await api.journal.getJournals();
      setJournals(result);
      return result;
    } catch (error) {
      console.error("Failed to load journals:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJournals();
  }, []);

  return { journals, setJournals, loading, loadJournals };
}

function useNotes(selectedJournalId: number | null) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [selectedNoteId, setSelectedNoteId] = useState<number | null>(null);

  useEffect(() => {
    if (!selectedJournalId) {
      setNotes([]);
      setSelectedNoteId(null);
      return;
    }

    const loadNotes = async () => {
      const api = useRunaAPI();
      if (!api) return;
      try {
        const result = await api.journal.getNotes(selectedJournalId);
        setNotes(result);
        setSelectedNoteId((prev) =>
          prev && result.some((n) => n.id === prev)
            ? prev
            : (result[0]?.id ?? null),
        );
      } catch (error) {
        console.error("Failed to load notes:", error);
      }
    };

    loadNotes();
  }, [selectedJournalId]);

  return { notes, setNotes, selectedNoteId, setSelectedNoteId };
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

const confirmAction = (message: string) => window.confirm(message);

// ============================================================
// SUB-COMPONENTS
// ============================================================

function NoteList({
  notes,
  selectedId,
  onSelect,
  searchQuery,
  onSearchChange,
  journalTitle,
  onNewNote,
  isLoading = false,
}: {
  notes: Note[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  journalTitle: string;
  onNewNote: () => void;
  isLoading?: boolean;
}) {
  const filteredNotes = useMemo(() => {
    return filterNotes(notes, searchQuery).sort((a, b) =>
      b.updated_at.localeCompare(a.updated_at),
    );
  }, [notes, searchQuery]);

  return (
    <div className="flex min-h-[600px] flex-col rounded-xl border border-line bg-surface">
      <div className="border-b border-line p-4">
        <div className="mb-3">
          <h2 className="text-[16px] font-medium text-ink">{journalTitle}</h2>
        </div>
        <div className="relative">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search notes..."
            className="w-full rounded-lg border border-line bg-background py-2 pl-9 pr-3 text-[12px] text-ink outline-none placeholder:text-muted focus:border-accent"
          />
        </div>
      </div>

      <div className="custom-scrollbar flex-1 overflow-y-auto p-2">
        {isLoading ? (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-muted">Loading...</p>
          </div>
        ) : filteredNotes.length === 0 ? (
          <div className="flex h-full min-h-[300px] flex-col items-center justify-center px-6 text-center">
            <FileText size={28} className="mb-3 text-muted opacity-40" />
            <p className="text-[13px] text-ink">No notes yet</p>
            <p className="mt-1 text-[11px] text-muted">
              Start writing something in this journal.
            </p>
            <button
              className="mt-4 rounded-lg bg-accent px-3 py-2 text-[12px] text-white hover:opacity-90"
              onClick={onNewNote}
            >
              Create Note
            </button>
          </div>
        ) : (
          filteredNotes.map((note) => {
            const isSelected = note.id === selectedId;
            const preview = getNotePreview(note.content);
            const progress = getChecklistProgress(note.checklist);

            return (
              <button
                key={note.id}
                onClick={() => onSelect(note.id)}
                className={`
                  mb-1 w-full rounded-lg p-3 text-left transition-colors
                  ${isSelected ? "bg-accent-soft" : "hover:bg-surface-hover"}
                `}
              >
                <div className="flex items-start gap-2.5">
                  <FileText
                    size={15}
                    className={`mt-0.5 shrink-0 ${isSelected ? "text-accent" : "text-muted"}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-[13px] ${isSelected ? "font-medium text-accent" : "text-ink"}`}
                    >
                      {note.title}
                    </p>
                    {preview && (
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted">
                        {preview}
                      </p>
                    )}
                    <div className="mt-2 flex items-center gap-2">
                      <p className="text-[10px] text-muted opacity-70">
                        Updated {formatLongDate(note.updated_at)}
                      </p>
                      {progress.total > 0 && (
                        <>
                          <span className="text-[10px] text-muted opacity-40">
                            •
                          </span>
                          <p className="text-[10px] text-accent">
                            ✓ {progress.completed}/{progress.total}
                          </p>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

function ChecklistSection({
  note,
  onUpdateNote,
  onToggleItem,
  onUpdateItem,
  onDeleteItem,
  onAddItem,
  onDeleteChecklist,
  onUpdateChecklistTitle,
  onCreateChecklist,
}: {
  note: Note;
  onUpdateNote: (
    id: number,
    changes: { title?: string; content?: string },
  ) => void;
  onToggleItem: (noteId: number, itemId: number) => void;
  onUpdateItem: (noteId: number, itemId: number, text: string) => void;
  onDeleteItem: (noteId: number, itemId: number) => void;
  onAddItem: (noteId: number) => void;
  onDeleteChecklist: (noteId: number) => void;
  onUpdateChecklistTitle: (noteId: number, title: string) => void;
  onCreateChecklist: (noteId: number) => void;
}) {
  if (!note.checklist) {
    return (
      <button
        onClick={() => onCreateChecklist(note.id)}
        className="mt-4 flex items-center gap-2 rounded-lg border border-dashed border-line px-3 py-2.5 text-[12px] text-muted transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
      >
        <Check size={14} />
        Add Checklist
      </button>
    );
  }

  const progress = getChecklistProgress(note.checklist);

  return (
    <div className="mt-5 rounded-xl border border-line bg-background p-4">
      <div className="mb-4">
        <div className="flex items-center gap-2">
          <input
            value={note.checklist.title}
            onChange={(e) => onUpdateChecklistTitle(note.id, e.target.value)}
            className="min-w-0 flex-1 bg-transparent text-[14px] font-medium text-ink outline-none"
          />
          <button
            onClick={() => onDeleteChecklist(note.id)}
            className="shrink-0 rounded-md p-1.5 text-muted transition-colors hover:bg-surface-hover hover:text-red-400"
          >
            <Trash2 size={14} />
          </button>
        </div>
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between">
            <span className="text-[10px] text-muted">
              {progress.completed} of {progress.total} completed
            </span>
            <span className="text-[10px] text-muted">
              {progress.percentage}%
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-1">
        {note.checklist.items.map((item) => (
          <div
            key={item.id}
            className="group flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-surface-hover"
          >
            <button
              onClick={() => onToggleItem(note.id, item.id)}
              className={`
                flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition-all
                ${item.completed ? "border-accent bg-accent text-white" : "border-line hover:border-accent"}
              `}
            >
              {item.completed && <Check size={12} />}
            </button>
            <input
              value={item.text}
              onChange={(e) => onUpdateItem(note.id, item.id, e.target.value)}
              className={`
                min-w-0 flex-1 bg-transparent text-[13px] outline-none
                ${item.completed ? "text-muted line-through opacity-60" : "text-ink"}
              `}
            />
            <button
              onClick={() => onDeleteItem(note.id, item.id)}
              className="rounded-md p-1 text-muted opacity-0 transition-all hover:bg-surface hover:text-red-400 group-hover:opacity-100"
            >
              <X size={13} />
            </button>
          </div>
        ))}
      </div>

      <button
        onClick={() => onAddItem(note.id)}
        className="mt-3 flex items-center gap-1.5 rounded-lg px-2 py-2 text-[12px] text-muted transition-colors hover:bg-surface-hover hover:text-accent"
      >
        <Plus size={14} />
        Add item
      </button>
    </div>
  );
}

function NoteEditor({
  note,
  journal,
  onUpdateNote,
  onDeleteNote,
  onToggleItem,
  onUpdateItem,
  onDeleteItem,
  onAddItem,
  onDeleteChecklist,
  onUpdateChecklistTitle,
  onCreateChecklist,
}: {
  note: Note | null;
  journal: JournalType | null;
  onUpdateNote: (
    id: number,
    changes: { title?: string; content?: string },
  ) => void;
  onDeleteNote: (id: number) => void;
  onToggleItem: (noteId: number, itemId: number) => void;
  onUpdateItem: (noteId: number, itemId: number, text: string) => void;
  onDeleteItem: (noteId: number, itemId: number) => void;
  onAddItem: (noteId: number) => void;
  onDeleteChecklist: (noteId: number) => void;
  onUpdateChecklistTitle: (noteId: number, title: string) => void;
  onCreateChecklist: (noteId: number) => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [localTitle, setLocalTitle] = useState("");
  const [localContent, setLocalContent] = useState("");

  // Sync local state when note changes
  useEffect(() => {
    if (note) {
      setLocalTitle(note.title);
      setLocalContent(note.content);
      // Auto-focus on the title when note is selected
      setIsEditing(true);
    }
  }, [note]);

  if (!note) {
    return (
      <div className="flex h-full min-h-[600px] flex-col items-center justify-center px-8 text-center">
        <BookOpen size={34} className="mb-4 text-muted opacity-30" />
        <h2 className="text-[15px] text-ink">Nothing selected</h2>
        <p className="mt-1 max-w-xs text-[12px] leading-relaxed text-muted">
          Select a note from this journal or create a new one to start writing.
        </p>
      </div>
    );
  }

  // Auto-save on blur or with debounced saves
  const handleTitleBlur = () => {
    if (localTitle.trim() !== note.title) {
      onUpdateNote(note.id, { title: localTitle.trim() || "Untitled" });
    }
  };

  const handleContentBlur = () => {
    if (localContent !== note.content) {
      onUpdateNote(note.id, { content: localContent });
    }
  };

  // Handle Enter key to save and move to content
  const handleTitleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      (e.target as HTMLInputElement).blur();
      // Focus on content textarea
      const contentTextarea = document.querySelector(
        'textarea[placeholder="Start writing..."]',
      ) as HTMLTextAreaElement;
      if (contentTextarea) {
        setTimeout(() => contentTextarea.focus(), 50);
      }
    }
  };

  return (
    <>
      <div className="flex items-start justify-between border-b border-line p-5">
        <div className="min-w-0 flex-1 ">
          <p className="mb-2 text-[11px] text-muted">{journal?.title}</p>
          <div className="relative">
            <input
              value={localTitle}
              onChange={(e) => setLocalTitle(e.target.value)}
              onBlur={handleTitleBlur}
              onKeyDown={handleTitleKeyDown}
              placeholder="Untitled"
              className="w-full bg-transparent font-serif text-[23px] font-normal text-ink outline-none placeholder:text-muted/40"
              autoFocus={isEditing}
              onClick={(e) => e.currentTarget.select()}
            />
            <div className="pointer-events-none absolute bottom-0 left-0 right-0 h-px bg-gradient-to-r from-accent/30 to-transparent opacity-0 transition-opacity duration-200 group-focus-within:opacity-100" />
          </div>
          <p className="mt-1 text-[11px] text-muted">
            Last updated on {formatLongDate(note.updated_at)}
          </p>
        </div>
        <button
          className="ml-4 rounded-lg p-2 text-muted transition-colors hover:bg-surface-hover hover:text-red-400"
          onClick={() => onDeleteNote(note.id)}
        >
          <Trash2 size={15} />
        </button>
      </div>

      <div className="p-6">
        <div className="relative">
          <textarea
            value={localContent}
            onChange={(e) => setLocalContent(e.target.value)}
            onBlur={handleContentBlur}
            placeholder="Start writing..."
            className="min-h-[160px] w-full resize-none bg-transparent text-[14px] custom-scrollbar leading-7 text-ink outline-none placeholder:text-muted/40"
          />
          {!localContent && (
            <div className="pointer-events-none absolute inset-0 flex items-start justify-start text-muted/40 text-[14px] leading-7">
              Start writing...
            </div>
          )}
        </div>

        <ChecklistSection
          note={note}
          onUpdateNote={onUpdateNote}
          onToggleItem={onToggleItem}
          onUpdateItem={onUpdateItem}
          onDeleteItem={onDeleteItem}
          onAddItem={onAddItem}
          onDeleteChecklist={onDeleteChecklist}
          onUpdateChecklistTitle={onUpdateChecklistTitle}
          onCreateChecklist={onCreateChecklist}
        />

        <div className="mt-8 border-t border-line pt-4">
          <p className="text-[10px] text-muted opacity-60">
            Your notes can contain thoughts, ideas, and interactive checklists.
          </p>
        </div>
      </div>
    </>
  );
}

function JournalList({
  journals,
  selectedId,
  onSelect,
  onDeleteJournal, // Add this prop
}: {
  journals: JournalType[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onDeleteJournal: (id: number) => void; // New prop
}) {
  return ( 
    <div className="rounded-xl border border-line bg-surface p-3 ">
      <div className="mb-3 flex items-center justify-between px-2">
        <p className="text-[12px] font-medium uppercase tracking-wide text-muted">
          Journals
        </p>
        {/* Optional: Add a count badge */}
        <span className="text-[10px] text-muted opacity-60">
          {journals.length}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        {journals.map((journal) => {
          const isSelected = journal.id === selectedId;
          return (
            <div
              key={journal.id}
              className={`group flex w-full items-center gap-2 rounded-lg px-2.5 py-2.5 transition-colors
                ${isSelected ? "bg-accent-soft" : "hover:bg-surface-hover"}`}
            >
              <button
                onClick={() => onSelect(journal.id)}
                className="flex flex-1 items-center gap-2.5 text-left"
              >
                <BookOpen size={16} className="shrink-0" />
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate text-[13px] ${isSelected ? "font-medium text-accent" : "text-muted group-hover:text-ink"}`}
                  >
                    {journal.title}
                  </p>
                  <p className="mt-0.5 text-[10px] opacity-60">
                    {journal.note_count} note
                    {journal.note_count !== 1 ? "s" : ""}
                  </p>
                </div>
                <ChevronRight
                  size={13}
                  className={`shrink-0 transition-opacity ${isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-50"}`}
                />
              </button>
              {/* Delete button - only show on hover or when selected */}
              <button
                onClick={(e) => {
                  e.stopPropagation(); // Prevent triggering the parent button
                  onDeleteJournal(journal.id);
                }}
                className={`shrink-0 rounded-md p-1.5 text-muted transition-all hover:bg-red-50 hover:text-red-400
                  ${isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-50"}`}
                title="Delete Journal?"
              >
                <Trash2 size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  onConfirm,
  confirmText = "Create",
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  onConfirm: () => void;
  confirmText?: string;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30">
      <div className="w-[420px] rounded-xl border border-line bg-surface p-5 shadow-xl">
        <h2 className="text-[17px] font-medium text-ink">{title}</h2>
        <p className="mt-1 text-[12px] text-muted">{subtitle}</p>
        {children}
        <div className="mt-5 flex justify-end gap-2">
          <button
            className="rounded-lg px-3 py-2 text-[12px] text-muted hover:bg-surface-hover"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            className="rounded-lg bg-accent px-3 py-2 text-[12px] text-white hover:opacity-90"
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

function ConfirmModal({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = "Delete",
  cancelText = "Cancel",
  isDanger = true,
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  isDanger?: boolean;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="w-[400px] rounded-xl border border-line bg-surface p-6 shadow-xl">
        <h2 className="text-[17px] font-medium text-ink">{title}</h2>
        <p className="mt-2 text-[13px] text-muted leading-relaxed">{message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <button
            className="rounded-lg px-4 py-2 text-[12px] text-muted hover:bg-surface-hover transition-colors"
            onClick={onClose}
          >
            {cancelText}
          </button>
          <button
            className={`rounded-lg px-4 py-2 text-[12px] text-white transition-colors ${
              isDanger
                ? "bg-red-500 hover:bg-red-600"
                : "bg-accent hover:opacity-90"
            }`}
            onClick={onConfirm}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================
// MAIN COMPONENT
// ============================================================

export function Journal() {
  const [searchQuery, setSearchQuery] = useState("");
  const [showNewJournal, setShowNewJournal] = useState(false);
  const [showNewNote, setShowNewNote] = useState(false);
  const [newJournalTitle, setNewJournalTitle] = useState("");
  const [newJournalDescription, setNewJournalDescription] = useState("");
  const [newNoteTitle, setNewNoteTitle] = useState("");
  const [newNoteContent, setNewNoteContent] = useState("");
  const [selectedJournalId, setSelectedJournalId] = useState<number | null>(
    null,
  );

  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [confirmConfig, setConfirmConfig] = useState<{
    title: string;
    message: string;
    onConfirm: () => void;
    confirmText?: string;
    isDanger?: boolean;
  } | null>(null);

  const api = useRunaAPI();
  const { journals, setJournals, loading, loadJournals } = useJournals();
  const { notes, setNotes, selectedNoteId, setSelectedNoteId } =
    useNotes(selectedJournalId);

  const selectedJournal =
    journals.find((j) => j.id === selectedJournalId) ?? null;
  const selectedNote = notes.find((n) => n.id === selectedNoteId) ?? null;

  const showConfirmation = (
    title: string,
    message: string,
    onConfirm: () => void,
    confirmText: string = "Delete",
    isDanger: boolean = true,
  ) => {
    setConfirmConfig({ title, message, onConfirm, confirmText, isDanger });
    setShowConfirmModal(true);
  };

  // ============================================================
  // HANDLERS
  // ============================================================

  const handleSelectJournal = (id: number) => {
    setSelectedJournalId(id);
    setSelectedNoteId(null);
    setSearchQuery("");
  };

  // Add this handler in the Journal component (around line 470, near other handlers)
  const handleDeleteJournal = async (journalId: number) => {
    const journal = journals.find((j) => j.id === journalId);
    if (!journal) return;

    showConfirmation(
      `Delete "${journal.title}"?`,
      `This will permanently delete the journal "${journal.title}" and all ${journal.note_count} note${journal.note_count !== 1 ? "s" : ""} inside it. This action cannot be undone.`,
      async () => {
        if (!api) return;
        try {
          await api.journal.deleteJournal(journalId);
          setJournals((prev) => prev.filter((j) => j.id !== journalId));
          if (selectedJournalId === journalId) {
            setSelectedJournalId(null);
            setSelectedNoteId(null);
          }
          await loadJournals();
          setShowConfirmModal(false);
        } catch (error) {
          console.error("Failed to delete journal:", error);
        }
      },
      "Delete Journal",
    );
  };

  const handleCreateJournal = async () => {
    const title = newJournalTitle.trim();
    if (!title || !api) return;
    try {
      const journal = await api.journal.createJournal({
        title,
        description: newJournalDescription.trim(),
      });
      setJournals((prev) => [...prev, journal]);
      setSelectedJournalId(journal.id);
      setNewJournalTitle("");
      setNewJournalDescription("");
      setShowNewJournal(false);
    } catch (error) {
      console.error("Failed to create journal:", error);
    }
  };

  const handleCreateNote = async () => {
    if (!selectedJournal || !newNoteTitle.trim() || !api) return;
    try {
      const note = await api.journal.createNote({
        journalId: selectedJournal.id,
        title: newNoteTitle.trim(),
        content: newNoteContent,
      });
      setNotes((prev) => [note, ...prev]);
      setSelectedNoteId(note.id);
      setNewNoteTitle("");
      setNewNoteContent("");
      setShowNewNote(false);
      const updatedJournals = await api.journal.getJournals();
      setJournals(updatedJournals);
    } catch (error) {
      console.error("Failed to create note:", error);
    }
  };

  const handleDeleteNote = async (noteId: number) => {
    const note = notes.find((n) => n.id === noteId);
    if (!note) return;

    showConfirmation(
      `Delete "${note.title}"?`,
      `This will permanently delete the note "${note.title}". This action cannot be undone.`,
      async () => {
        if (!api) return;
        try {
          await api.journal.deleteNote(noteId);
          const remaining = notes.filter((n) => n.id !== noteId);
          setNotes(remaining);
          if (selectedNoteId === noteId) {
            setSelectedNoteId(remaining[0]?.id ?? null);
          }
          setJournals(await api.journal.getJournals());
          setShowConfirmModal(false);
        } catch (error) {
          console.error("Failed to delete note:", error);
        }
      },
      "Delete Note",
    );
  };

  const handleUpdateNote = async (
    noteId: number,
    changes: { title?: string; content?: string },
  ) => {
    const note = notes.find((n) => n.id === noteId);
    if (!note || !api) return;

    const updatedTitle = changes.title ?? note.title;
    const updatedContent = changes.content ?? note.content;

    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId
          ? { ...n, title: updatedTitle, content: updatedContent }
          : n,
      ),
    );

    try {
      const updated = await api.journal.updateNote(noteId, {
        title: updatedTitle,
        content: updatedContent,
      });
      if (updated)
        setNotes((prev) => prev.map((n) => (n.id === noteId ? updated : n)));
    } catch (error) {
      console.error("Failed to update note:", error);
    }
  };

  const handleCreateChecklist = async (noteId: number) => {
    if (!api) return;
    try {
      const checklist = await api.journal.createChecklist(noteId);
      setNotes((prev) =>
        prev.map((n) => (n.id === noteId ? { ...n, checklist } : n)),
      );
    } catch (error) {
      console.error("Failed to create checklist:", error);
    }
  };

  const handleDeleteChecklist = async (noteId: number) => {
    const note = notes.find((n) => n.id === noteId);
    if (!note?.checklist) return;

    showConfirmation(
      "Delete Checklist?",
      `This will permanently delete the checklist "${note.checklist.title}" and all its items. This action cannot be undone.`,
      async () => {
        if (!api) return;
        try {
          await api.journal.deleteChecklist(note.checklist.id);
          setNotes((prev) =>
            prev.map((n) => (n.id === noteId ? { ...n, checklist: null } : n)),
          );
          setShowConfirmModal(false);
        } catch (error) {
          console.error("Failed to delete checklist:", error);
        }
      },
      "Delete Checklist",
    );
  };

  const handleUpdateChecklistTitle = async (noteId: number, title: string) => {
    const note = notes.find((n) => n.id === noteId);
    if (!note?.checklist || !api) return;

    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId && n.checklist
          ? { ...n, checklist: { ...n.checklist, title } }
          : n,
      ),
    );

    try {
      const updated = await api.journal.updateChecklist(
        note.checklist.id,
        title,
      );
      if (updated)
        setNotes((prev) =>
          prev.map((n) => (n.id === noteId ? { ...n, checklist: updated } : n)),
        );
    } catch (error) {
      console.error("Failed to update checklist:", error);
    }
  };

  const handleAddChecklistItem = async (noteId: number) => {
    const note = notes.find((n) => n.id === noteId);
    if (!note?.checklist || !api) return;
    try {
      const item = await api.journal.addChecklistItem(note.checklist.id);
      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId && n.checklist
            ? {
                ...n,
                checklist: {
                  ...n.checklist,
                  items: [...n.checklist.items, item],
                },
              }
            : n,
        ),
      );
    } catch (error) {
      console.error("Failed to add checklist item:", error);
    }
  };

  const handleUpdateChecklistItem = async (
    noteId: number,
    itemId: number,
    text: string,
  ) => {
    const note = notes.find((n) => n.id === noteId);
    const item = note?.checklist?.items.find((i) => i.id === itemId);
    if (!item || !api) return;

    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId && n.checklist
          ? {
              ...n,
              checklist: {
                ...n.checklist,
                items: n.checklist.items.map((i) =>
                  i.id === itemId ? { ...i, text } : i,
                ),
              },
            }
          : n,
      ),
    );

    try {
      const updated = await api.journal.updateChecklistItem(itemId, {
        text,
        completed: item.completed,
      });
      if (updated)
        setNotes((prev) =>
          prev.map((n) =>
            n.id === noteId && n.checklist
              ? {
                  ...n,
                  checklist: {
                    ...n.checklist,
                    items: n.checklist.items.map((i) =>
                      i.id === itemId ? updated : i,
                    ),
                  },
                }
              : n,
          ),
        );
    } catch (error) {
      console.error("Failed to update checklist item:", error);
    }
  };

  const handleToggleChecklistItem = async (noteId: number, itemId: number) => {
    const note = notes.find((n) => n.id === noteId);
    const item = note?.checklist?.items.find((i) => i.id === itemId);
    if (!item || !api) return;

    const updatedCompleted = !item.completed;

    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId && n.checklist
          ? {
              ...n,
              checklist: {
                ...n.checklist,
                items: n.checklist.items.map((i) =>
                  i.id === itemId ? { ...i, completed: updatedCompleted } : i,
                ),
              },
            }
          : n,
      ),
    );

    try {
      const updated = await api.journal.updateChecklistItem(itemId, {
        text: item.text,
        completed: updatedCompleted,
      });
      if (updated)
        setNotes((prev) =>
          prev.map((n) =>
            n.id === noteId && n.checklist
              ? {
                  ...n,
                  checklist: {
                    ...n.checklist,
                    items: n.checklist.items.map((i) =>
                      i.id === itemId ? updated : i,
                    ),
                  },
                }
              : n,
          ),
        );
    } catch (error) {
      console.error("Failed to toggle checklist item:", error);
    }
  };

  const handleDeleteChecklistItem = async (noteId: number, itemId: number) => {
    if (!api) return;
    try {
      await api.journal.deleteChecklistItem(itemId);
      setNotes((prev) =>
        prev.map((n) =>
          n.id === noteId && n.checklist
            ? {
                ...n,
                checklist: {
                  ...n.checklist,
                  items: n.checklist.items.filter((i) => i.id !== itemId),
                },
              }
            : n,
        ),
      );
    } catch (error) {
      console.error("Failed to delete checklist item:", error);
    }
  };

  // ============================================================
  // RENDER
  // ============================================================

  if (loading) {
    return (
      <div className="flex min-h-[600px] items-center justify-center">
        <p className="text-sm text-muted">Loading journal...</p>
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-serif text-[26px] font-normal text-ink">
            Journal
          </h1>
          <p className="mt-1 text-[14px] text-muted">
            A place for your thoughts, memories, and notes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            className="flex items-center gap-1.5 rounded-lg border border-line px-3 py-2 text-sm text-muted transition-colors hover:bg-surface-hover"
            onClick={() => setShowNewJournal(true)}
          >
            <Folder size={15} /> New Journal
          </button>
          <button
            className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-2 text-sm text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            onClick={() => setShowNewNote(true)}
            disabled={!selectedJournal}
          >
            <Plus size={15} /> New Note
          </button>
        </div>
      </div>

      {/* Three Column Layout */}
      <div className="grid grid-cols-[220px_320px_1fr] gap-4">
        <JournalList
          journals={journals}
          selectedId={selectedJournalId}
          onSelect={handleSelectJournal}
          onDeleteJournal={handleDeleteJournal}
        />

        <NoteList
          notes={notes}
          selectedId={selectedNoteId}
          onSelect={setSelectedNoteId}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          journalTitle={selectedJournal?.title ?? "Journal"}
          onNewNote={() => setShowNewNote(true)}
        />

        <div className="min-h-[600px] rounded-xl border border-line bg-surface">
          <NoteEditor
            note={selectedNote}
            journal={selectedJournal}
            onUpdateNote={handleUpdateNote}
            onDeleteNote={handleDeleteNote}
            onToggleItem={handleToggleChecklistItem}
            onUpdateItem={handleUpdateChecklistItem}
            onDeleteItem={handleDeleteChecklistItem}
            onAddItem={handleAddChecklistItem}
            onDeleteChecklist={handleDeleteChecklist}
            onUpdateChecklistTitle={handleUpdateChecklistTitle}
            onCreateChecklist={handleCreateChecklist}
          />
        </div>
      </div>

      {/* Modals */}
      <Modal
        isOpen={showNewJournal}
        onClose={() => setShowNewJournal(false)}
        title="New Journal"
        subtitle="Create a new place to organize your notes."
        onConfirm={handleCreateJournal}
      >
        <div className="mt-5">
          <label className="mb-1.5 block text-[12px] text-muted">Name</label>
          <input
            autoFocus
            value={newJournalTitle}
            onChange={(e) => setNewJournalTitle(e.target.value)}
            placeholder="e.g. 4th Semester"
            className="w-full rounded-lg border border-line bg-background px-3 py-2.5 text-[13px] text-ink outline-none placeholder:text-muted focus:border-accent"
          />
        </div>
        <div className="mt-4">
          <label className="mb-1.5 block text-[12px] text-muted">
            Description
          </label>
          <textarea
            value={newJournalDescription}
            onChange={(e) => setNewJournalDescription(e.target.value)}
            placeholder="What is this journal about?"
            rows={3}
            className="w-full resize-none rounded-lg border border-line bg-background px-3 py-2.5 text-[13px] text-ink outline-none placeholder:text-muted focus:border-accent"
          />
        </div>
      </Modal>

      <Modal
        isOpen={showNewNote}
        onClose={() => setShowNewNote(false)}
        title="New Note"
        subtitle={`Writing inside ${selectedJournal?.title ?? ""}`}
        onConfirm={handleCreateNote}
        confirmText="Create Note"
      >
        <div className="mt-5">
          <label className="mb-1.5 block text-[12px] text-muted">Title</label>
          <input
            autoFocus
            value={newNoteTitle}
            onChange={(e) => setNewNoteTitle(e.target.value)}
            placeholder="What are you writing about?"
            className="w-full rounded-lg border border-line bg-background px-3 py-2.5 text-[13px] text-ink outline-none placeholder:text-muted focus:border-accent"
          />
        </div>
        <div className="mt-4">
          <label className="mb-1.5 block text-[12px] text-muted">Note</label>
          <textarea
            value={newNoteContent}
            onChange={(e) => setNewNoteContent(e.target.value)}
            placeholder="Start writing..."
            rows={8}
            className="w-full resize-none rounded-lg border border-line bg-background px-3 py-2.5 text-[13px] leading-relaxed text-ink outline-none placeholder:text-muted focus:border-accent"
          />
        </div>
      </Modal>

      <ConfirmModal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={() => {
          if (confirmConfig) {
            confirmConfig.onConfirm();
          }
        }}
        title={confirmConfig?.title || ""}
        message={confirmConfig?.message || ""}
        confirmText={confirmConfig?.confirmText || "Delete"}
        isDanger={confirmConfig?.isDanger ?? true}
      />
    </div>
  );
}
