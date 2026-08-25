import { Send } from "lucide-react";

export function Chat() {
  const chats = [
    {
      id: 1,
      title: "Morning Planning",
      date: "Today",
    },
    {
      id: 2,
      title: "Database Assignment",
      date: "Today",
    },
    {
      id: 3,
      title: "Project Discussion",
      date: "Yesterday",
    },
    {
      id: 4,
      title: "Study Plan",
      date: "Yesterday",
    },
  ];

  const messages = [
    {
      id: 1,
      chatId: 2,
      role: "assistant",
      text: "Good morning. How can I help you today?",
    },
    {
      id: 2,
      chatId: 2,
      role: "user",
      text: "Remind me about my assignment.",
    },
    {
      id: 3,
      chatId: 2,
      role: "assistant",
      text: "Your database assignment is due Friday.",
    },
    {
      id: 4,
      chatId: 2,
      role: "user",
      text: "Oh right. I almost forgot about that.",
    },
    {
      id: 5,
      chatId: 2,
      role: "assistant",
      text: "That's why I'm here. I'll make sure you don't forget.",
    },
  ];

  const selectedChatId = 2;

  const selectedChat = chats.find((chat) => chat.id === selectedChatId);

  const currentMessages = messages.filter(
    (message) => message.chatId === selectedChatId,
  );

  const todayChats = chats.filter((chat) => chat.date === "Today");

  const yesterdayChats = chats.filter((chat) => chat.date === "Yesterday");

  return (
    <div className="flex h-full min-h-0 w-full">
      {/* =====================================================
          LEFT — CHAT HISTORY
      ====================================================== */}
      <aside className="flex w-[240px] shrink-0 flex-col border-r border-line pr-6">
        <h1 className="font-serif text-[26px] text-ink">Chats</h1>

        <button
          type="button"
          className="mt-6 w-full rounded-xl border border-line bg-surface px-4 py-3 text-left text-sm text-ink transition hover:bg-accent-soft hover:text-accent"
        >
          + New Chat
        </button>

        <div className="mt-6 min-h-0 flex-1 overflow-y-auto">
          {/* Today */}
          <div>
            <p className="mb-2 px-2 text-xs font-medium uppercase tracking-wider text-ink/40">
              Today
            </p>

            <div className="flex flex-col gap-1">
              {todayChats.map((chat) => (
                <button
                  key={chat.id}
                  type="button"
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                    chat.id === selectedChatId
                      ? "bg-accent-soft text-accent"
                      : "text-ink/70 hover:bg-surface"
                  }`}
                >
                  <span className="block truncate">{chat.title}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Yesterday */}
          <div className="mt-6">
            <p className="mb-2 px-2 text-xs font-medium uppercase tracking-wider text-ink/40">
              Yesterday
            </p>

            <div className="flex flex-col gap-1">
              {yesterdayChats.map((chat) => (
                <button
                  key={chat.id}
                  type="button"
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${
                    chat.id === selectedChatId
                      ? "bg-accent-soft text-accent"
                      : "text-ink/70 hover:bg-surface"
                  }`}
                >
                  <span className="block truncate">{chat.title}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* =====================================================
          MIDDLE — CURRENT CONVERSATION
      ====================================================== */}
      <main className="flex min-w-0 flex-1 flex-col px-8">
        {/* Header */}
        <div>
          <h2 className="font-serif text-[26px] text-ink">
            {selectedChat?.title}
          </h2>

          <p className="mt-1 text-sm text-ink/50">Conversation with Runa</p>
        </div>

        {/* Messages */}
        <div className="mt-6 flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto pr-2">
          {currentMessages.map((message) => {
            const isAssistant = message.role === "assistant";

            return (
              <div
                key={message.id}
                className={`flex w-full flex-col ${
                  isAssistant ? "items-end" : "items-start"
                }`}
              >
                {/* Sender */}
                <span
                  className={`mb-1 px-1 text-xs ${
                    isAssistant
                      ? "text-right text-ink/40"
                      : "text-left text-accent/70"
                  }`}
                >
                  {isAssistant ? "Runa" : "You"}
                </span>

                {/* Message Bubble */}
                <div
                  className={`relative max-w-[70%] px-4 py-3 text-sm leading-relaxed ${
                    isAssistant
                      ? "rounded-2xl rounded-br-none border border-line bg-surface text-ink shadow-sm"
                      : "rounded-2xl rounded-bl-none bg-accent text-white"
                  }`}
                >
                  {message.text}

                  
                  
                </div>
              </div>
            );
          })}
        </div>

        {/* Message Composer */}
        <div className="pt-6">
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface p-2 transition focus-within:border-accent">
            <input
              type="text"
              placeholder="Message Runa..."
              className="min-w-0 flex-1 bg-transparent px-2 py-1 text-sm text-ink outline-none placeholder:text-ink/40"
            />

            <button
              type="button"
              aria-label="Send message"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent text-white transition hover:opacity-90"
            >
              <Send size={16} strokeWidth={2} />
            </button>
          </div>
        </div>
      </main>

      {/* =====================================================
          RIGHT — CHARACTER
      ====================================================== */}
      <aside className="flex w-[280px] shrink-0 flex-col items-center border-l border-line pl-6">
        <div className="flex flex-col min-h-0 w-full flex-1 items-center justify-center gap-6">
          <div>
<img
            src="/characters/runa-neutral.png"
            alt="Runa"
            className="max-h-[500px] w-full object-contain"
          />
          </div>
          
           <div className="mb-6 text-center">
          <p className="font-serif text-lg text-ink">Runa</p>

          <p className="mt-1 text-xs text-ink/40">Listening...</p>
        </div>
        </div>

       
      </aside>
    </div>
  );
}
