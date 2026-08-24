import type {
  Checklist,
  ChecklistProgress,
  Note,
} from "../types/journal";

export function getChecklistProgress(
  checklist: Checklist | null
): ChecklistProgress {
  if (!checklist || checklist.items.length === 0) {
    return {
      completed: 0,
      total: 0,
      percentage: 0,
    };
  }

  const completed = checklist.items.filter(
    (item) => item.completed
  ).length;

  const total = checklist.items.length;

  return {
    completed,
    total,
    percentage: Math.round(
      (completed / total) * 100
    ),
  };
}

export function getNotePreview(
  content: string
): string {
  return content
    .replace(/\n/g, " ")
    .trim();
}

export function formatShortDate(
  date: string
): string {
  if (!date) {
    return "";
  }

  return new Date(
    date.includes("T")
      ? date
      : `${date}T00:00:00`
  ).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

export function formatLongDate(date: string): string {
  if (!date) return "";

  const datePart = date.split(/[T ]/)[0];
  const [year, month, day] = datePart.split("-").map(Number);

  if (!year || !month || !day) {
    return "";
  }

  const suffix =
    day % 10 === 1 && day !== 11
      ? "st"
      : day % 10 === 2 && day !== 12
      ? "nd"
      : day % 10 === 3 && day !== 13
      ? "rd"
      : "th";

  const monthName = new Date(year, month - 1, day).toLocaleDateString(
    "en-US",
    {
      month: "long",
      year: "numeric"
    }
  );

  return `${day}${suffix} ${monthName}`;
}

export function filterNotes(
  notes: Note[],
  query: string
): Note[] {
  const normalizedQuery = query
    .trim()
    .toLowerCase();

  if (!normalizedQuery) {
    return notes;
  }

  return notes.filter((note) => {
    const matchesTitle =
      note.title
        .toLowerCase()
        .includes(normalizedQuery);

    const matchesContent =
      note.content
        .toLowerCase()
        .includes(normalizedQuery);

    const matchesChecklist =
      note.checklist?.items.some((item) =>
        item.text
          .toLowerCase()
          .includes(normalizedQuery)
      ) ?? false;

    return (
      matchesTitle ||
      matchesContent ||
      matchesChecklist
    );
  });
}