export function Task() {
  const tasks = [
    {
      title: "Finish Runa UI",
      priority: "High",
      done: false,
    },
    {
      title: "Learn Electron IPC",
      priority: "Medium",
      done: false,
    },
    {
      title: "Read TypeScript docs",
      priority: "Low",
      done: true,
    },
  ]

  return (
    <div className="max-w-3xl">
      <h1 className="font-serif text-[26px] text-ink">
        Tasks
      </h1>

      <div className="mt-6 flex flex-col gap-3">
        {tasks.map((task, i) => (
          <div
            key={i}
            className="flex items-center justify-between rounded-xl border border-line bg-surface p-4"
          >
            <div className="flex items-center gap-3">
              <div>
                {task.done ? "☑" : "☐"}
              </div>

              <div>
                <p className="text-sm text-ink">
                  {task.title}
                </p>

                <p className="text-xs text-muted">
                  {task.priority} priority
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}