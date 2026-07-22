export function Chat() {
  const messages = [
    {
      role: "assistant",
      text: "Good morning. How can I help you today?"
    },
    {
      role: "user",
      text: "Remind me about my assignment."
    },
    {
      role: "assistant",
      text: "Your database assignment is due Friday."
    },
  ]

  return (
    <div className="flex h-full max-w-3xl flex-col">
      <h1 className="font-serif text-[26px] text-ink">
        Chat
      </h1>

      <div className="mt-6 flex flex-col gap-4">
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`max-w-[70%] rounded-xl p-3 text-sm ${
              msg.role === "assistant"
                ? "bg-surface text-ink"
                : "ml-auto bg-accent-soft text-accent"
            }`}
          >
            {msg.text}
          </div>
        ))}
      </div>

      <div className="mt-auto pt-6">
        <input
          className="w-full rounded-xl border border-line bg-surface p-3 text-sm"
          placeholder="Message Runa..."
        />
      </div>
    </div>
  )
}