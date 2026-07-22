export function Note() {
  const notes = [
    {
      title: "Project Runa",
      content: "Build an AI assistant like Jarvis.",
      date: "Today",
    },
    {
      title: "College",
      content: "Finish database assignment.",
      date: "Yesterday",
    },
    {
      title: "Ideas",
      content: "Voice controlled desktop assistant.",
      date: "12 July",
    },
  ]

  return (
    <div className="max-w-4xl">
      <h1 className="font-serif text-[26px] text-ink">
        Notes
      </h1>

      <p className="mt-1 text-sm text-muted">
        Your personal notes
      </p>

      <div className="mt-6 grid grid-cols-2 gap-4">
        {notes.map((note, i) => (
          <div
            key={i}
            className="rounded-xl border border-line bg-surface p-4"
          >
            <h2 className="text-[15px] font-medium text-ink">
              {note.title}
            </h2>

            <p className="mt-2 text-sm text-muted">
              {note.content}
            </p>

            <p className="mt-4 text-xs text-muted">
              {note.date}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}