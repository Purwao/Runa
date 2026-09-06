import { useState, useEffect, useRef } from "react";
import { Send, Plus, Trash2 } from "lucide-react";
import Groq from "groq-sdk";
import type {
  Chat,
  Message,
  NewChat,
  NewMessage,
  MessageRole,
  RunaExpression,
} from "../types/chat";

// Initialize Groq client
const groq = new Groq({
  apiKey: "gsk_niceyoufoundmeherenowwhat:0",
  dangerouslyAllowBrowser: true,
});

const SUGGESTIONS = [
  "Remind me of my schedule today",
  "Help me plan my day",
  "I have an agenda, put it on my calendar",
  "What should I focus on rn?",
  "Give me study tips",
  "Surprise me!",
  "Help me get my life together",
];

// Request queue for rate limiting
let requestQueue: Array<() => Promise<any>> = [];
let isProcessingQueue = false;
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 2000;

async function processQueue() {
  if (isProcessingQueue || requestQueue.length === 0) return;

  isProcessingQueue = true;

  while (requestQueue.length > 0) {
    const request = requestQueue.shift();
    if (request) {
      const now = Date.now();
      const timeSinceLastRequest = now - lastRequestTime;
      if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
        await new Promise((resolve) =>
          setTimeout(resolve, MIN_REQUEST_INTERVAL - timeSinceLastRequest),
        );
      }
      lastRequestTime = Date.now();
      await request();
    }
  }

  isProcessingQueue = false;
}

function queueRequest<T>(request: () => Promise<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    requestQueue.push(async () => {
      try {
        const result = await request();
        resolve(result);
      } catch (error) {
        reject(error);
      }
    });
    processQueue();
  });
}

// Helper to extract JSON from response
function extractJSON(text: string): any {
  if (!text || text.trim() === "") return null;

  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;

  try {
    let cleaned = match[0]
      .replace(/,?\s*}/g, "}")
      .replace(/,?\s*\]/g, "]")
      .replace(/\\n/g, " ")
      .replace(/\\"/g, '"')
      .replace(/\s+/g, " ")
      .trim();

    return JSON.parse(cleaned);
  } catch (e) {
    return null;
  }
}

export function Chat() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isCreatingNewChat, setIsCreatingNewChat] = useState(false);
  const [currentExpression, setCurrentExpression] =
    useState<RunaExpression>("Neutral");
  const [imageError, setImageError] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const cooldownTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  let requestsCount = 0;

  const loadChats = async () => {
    try {
      setLoading(true);
      const data = await window.RunaAPI.chats.getAll();
      setChats(data);

      if (data.length > 0 && !selectedChatId) {
        setSelectedChatId(data[0].id);
      }
    } catch (error) {
      console.error("Failed to load chats:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadMessages = async (chatId: number) => {
    try {
      const data = await window.RunaAPI.messages.getByChatId(chatId);
      setMessages(data);

      const lastMessage = data[data.length - 1];
      if (lastMessage?.expression) {
        setCurrentExpression(lastMessage.expression);
        setImageError(false);
      }
    } catch (error) {
      console.error("Failed to load messages:", error);
    }
  };

  useEffect(() => {
    loadChats();
  }, []);

  useEffect(() => {
    if (selectedChatId) {
      loadMessages(selectedChatId);
    }
  }, [selectedChatId]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollTop = messagesEndRef.current.scrollHeight;
    }

    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.expression) {
      setCurrentExpression(lastMessage.expression);
      setImageError(false);
    }
  }, [messages]);

  useEffect(() => {
    return () => {
      if (cooldownTimeoutRef.current) {
        clearTimeout(cooldownTimeoutRef.current);
      }
    };
  }, []);

  const createNewChat = async () => {
    try {
      setIsCreatingNewChat(true);
      const newChat = await window.RunaAPI.chats.create({
        title: `Chat ${chats.length + 1}`,
      });

      setChats((prev) => [newChat, ...prev]);
      setSelectedChatId(newChat.id);
      setMessages([]);
      setCurrentExpression("Neutral");
      setImageError(false);

      setTimeout(() => {
        const inputElement = document.querySelector(
          'input[type="text"]',
        ) as HTMLInputElement;
        inputElement?.focus();
      }, 100);

      return newChat.id;
    } catch (error) {
      console.error("Failed to create chat:", error);
      throw error;
    } finally {
      setIsCreatingNewChat(false);
    }
  };

  const deleteChat = async (id: number) => {
    try {
      await window.RunaAPI.chats.delete(id);
      setChats((prev) => prev.filter((chat) => chat.id !== id));

      if (selectedChatId === id) {
        const remainingChats = chats.filter((chat) => chat.id !== id);
        setSelectedChatId(
          remainingChats.length > 0 ? remainingChats[0].id : null,
        );
        setMessages([]);
        setCurrentExpression("Neutral");
        setImageError(false);
      }
    } catch (error) {
      console.error("Failed to delete chat:", error);
    }
  };

  const getExpressionImage = (expression: RunaExpression): string =>
    `/runa/${expression}.png`;

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";

    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  // Send message with retry logic
  const sendMessage = async () => {
    const text = input.trim();
    if (!text || isLoading || isCreatingNewChat || isRateLimited) return;

    let chatId = selectedChatId;

    requestsCount++;
    console.log(`📊 Request #${requestsCount} at ${new Date().toISOString()}`);

    if (!chatId) {
      try {
        chatId = await createNewChat();
      } catch (error) {
        console.error("Failed to create new chat:", error);
        return;
      }
    }

    const userMessage: NewMessage = {
      chatId,
      role: "user",
      text,
      expression: null,
    };

    try {
      const savedUserMessage =
        await window.RunaAPI.messages.create(userMessage);
      setMessages((prev) => [...prev, savedUserMessage]);
      setInput("");
      setIsLoading(true);
      setCurrentExpression("Thinking");
      setImageError(false);

      // Updated system prompt - explicitly tell the model to return JSON
      const conversationMessages = [
        {
          role: "system" as const,
            content: `You are Runa, a personal AI assistant.

                     
                      You must ALWAYS respond with valid JSON in this exact format:
                      {
                        "messageResponse": "Your natural response to the user",
                        "expression": "One of: Frowns, Happy, Neutral, Pouts, Surprised, Taking Notes, Thinking, Waves, Yawns",
                        "action": {},
                        "data": {}
                      }

                      Examples:
                      {"messageResponse": "That is interesting", "expression": "Happy", "action": "none"}

                      Do not mention that you are an AI.
                      Do not explain your personality.
                      Do not use unnecessary formatting.
                      Just respond naturally to the user.`,
        },
        ...messages.map((msg) => ({
          role:
            msg.role === "runa"
              ? ("assistant" as const)
              : ("user" as const),
          content: msg.text,
        })),
        { role: "user" as const, content: text },
      ];

      // Use JSON mode
      const chatCompletion = await queueRequest(async () => {
        return await groq.chat.completions.create({
          messages: conversationMessages,
          model: "openai/gpt-oss-20b",
          temperature: 0.6,
          max_tokens: 2048,
          top_p: 0.95,
          stream: false,
          response_format: { type: "json_object" },
        });
      });

      const responseText = chatCompletion.choices[0]?.message?.content || "";

      console.log("📝 Raw Groq response:", responseText);

      // Now we can safely parse without worry
      let parsedResponse: any;
      let messageResponse: string;
      let expression: RunaExpression = "Neutral";
      let action: string = "none";
      let actionData: any = null;

      try {
        parsedResponse = JSON.parse(responseText);
        messageResponse =
          parsedResponse.messageResponse ||
          "I'm sorry, I wasn't able to respond.";
        expression = parsedResponse.expression || "Neutral";
        action = parsedResponse.action || "none";
        actionData = parsedResponse.data || null;
        console.log("✅ Successfully parsed JSON response");
      } catch (parseError) {
        console.error("Failed to parse JSON despite JSON mode:", parseError);

        // Fallback: Try to extract JSON
        const extracted = extractJSON(responseText);
        if (extracted) {
          messageResponse = extracted.messageResponse || responseText;
          expression = extracted.expression || "Neutral";
          action = extracted.action || "none";
          actionData = extracted.data || null;
        } else {
          messageResponse =
            responseText.trim() || "I'm sorry, I wasn't able to respond.";
          expression = "Neutral";
          action = "none";
          actionData = null;
        }
      }

      // Execute action if needed
      if (action && action !== "none") {
        console.log(`⚡ Executing action: ${action}`, actionData);
      }

      setCurrentExpression(expression);
      setImageError(false);
      setRetryCount(0);

      const assistantMessage: NewMessage = {
        chatId,
        role: "runa",
        text: messageResponse,
        expression,
      };

      const savedAssistantMessage =
        await window.RunaAPI.messages.create(assistantMessage);
      setMessages((prev) => [...prev, savedAssistantMessage]);

      if (isRateLimited) {
        setIsRateLimited(false);
      }
    } catch (error: any) {
      console.error("❌ Groq error:", error);

      let errorMessageText =
        "I'm sorry, something went wrong while I was trying to respond.";
      let expression: RunaExpression = "Frowns";

      if (error.status === 429) {
        errorMessageText =
          "I'm receiving too many requests right now. Please wait a moment and try again.";
        expression = "Thinking";
        setIsRateLimited(true);

        if (cooldownTimeoutRef.current) {
          clearTimeout(cooldownTimeoutRef.current);
        }
        cooldownTimeoutRef.current = setTimeout(() => {
          setIsRateLimited(false);
          console.log("✅ Rate limit cooldown complete");
        }, 5000);
      }

      setCurrentExpression(expression);
      setImageError(false);

      const errorMessage: NewMessage = {
        chatId,
        role: "runa",
        text: errorMessageText,
        expression,
      };

      const savedErrorMessage =
        await window.RunaAPI.messages.create(errorMessage);
      setMessages((prev) => [...prev, savedErrorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      sendMessage();
    }
  };

  const selectedChat = chats.find((chat) => chat.id === selectedChatId);

  const groupedChats = chats.reduce(
    (groups, chat) => {
      const dateKey = formatDate(chat.created_at);
      if (!groups[dateKey]) groups[dateKey] = [];
      groups[dateKey].push(chat);
      return groups;
    },
    {} as Record<string, Chat[]>,
  );

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-muted">Loading conversations...</div>
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col">
      <div className="flex items-center justify-between px-6 py-4 border-b border-line shrink-0">
        <div>
          <h1 className="font-serif text-[26px] font-normal text-ink">
            {selectedChat?.title || "Chats"}
          </h1>
          <p className="text-[14px] text-muted">
            {chats.length} conversation{chats.length !== 1 ? "s" : ""}
          </p>
        </div>

        <button
          className="rounded-lg bg-accent px-4 py-2 text-sm text-white hover:opacity-90 transition-opacity flex items-center gap-1.5"
          onClick={createNewChat}
          disabled={isCreatingNewChat}
        >
          <Plus size={16} />
          {isCreatingNewChat ? "Creating..." : "New Chat"}
        </button>
      </div>

      <div className="flex-1 flex min-h-0">
        <div className="w-[240px] shrink-0 border-r border-line p-4 overflow-y-auto">
          <div className="flex flex-col gap-3">
            {Object.entries(groupedChats).length > 0 ? (
              Object.entries(groupedChats).map(([dateKey, dateChats]) => (
                <div key={dateKey}>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-muted mb-2 px-1">
                    {dateKey}
                  </p>
                  <div className="flex flex-col gap-1">
                    {dateChats.map((chat) => (
                      <div
                        key={chat.id}
                        className={`
                          w-full text-left px-3 py-2.5 rounded-lg transition-colors
                          flex items-center justify-between group cursor-pointer
                          ${
                            selectedChatId === chat.id
                              ? "bg-accent-soft text-accent"
                              : "hover:bg-surface-hover text-ink"
                          }
                        `}
                        onClick={() => setSelectedChatId(chat.id)}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            setSelectedChatId(chat.id);
                          }
                        }}
                      >
                        <span className="text-sm truncate flex-1">
                          {chat.title}
                        </span>
                        <button
                          className={`
                            opacity-0 group-hover:opacity-100 transition-opacity
                            text-muted hover:text-red-400
                          `}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteChat(chat.id);
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center text-muted text-sm py-8">
                No conversations yet
                <br />
                <button
                  className="text-accent hover:underline mt-2"
                  onClick={createNewChat}
                  disabled={isCreatingNewChat}
                >
                  Start a new chat
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex-[3] min-w-0 flex flex-col bg-surface">
          {selectedChat ? (
            <>
              <div
                className="flex-1 overflow-y-auto p-4 space-y-4"
                ref={messagesEndRef}
              >
                {messages.length > 0 ? (
                  messages.map((message) => {
                    const isAssistant = message.role === "runa";
                    return (
                      <div
                        key={message.id}
                        className={`flex flex-col ${isAssistant ? "items-end" : "items-start"}`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[11px] text-muted">
                            {isAssistant ? "Runa" : "You"}
                          </span>
                          <span className="text-[10px] text-muted/50">
                            {new Date(message.created_at).toLocaleTimeString(
                              "en-US",
                              {
                                hour: "2-digit",
                                minute: "2-digit",
                              },
                            )}
                          </span>
                        </div>
                        <div
                          className={`
                            max-w-[70%] px-4 py-2.5 text-sm leading-relaxed
                            ${
                              isAssistant
                                ? "bg-surface-hover border border-line rounded-2xl rounded-br-none text-ink"
                                : "bg-accent text-white rounded-2xl rounded-bl-none"
                            }
                          `}
                        >
                          {message.text}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="flex flex-col items-center justify-center h-full">
                    <div className="text-center max-w-md">
                      <div className="w-20 h-20 rounded-full bg-accent-soft flex items-center justify-center mx-auto mb-4">
                        <span className="text-3xl">#</span>
                      </div>
                      <h3 className="font-serif text-2xl text-ink mb-2">
                        Start a Conversation
                      </h3>
                      <p className="text-muted text-sm mb-6">
                        Type a message below to begin chatting with Runa
                      </p>
                      <div className="bg-surface-hover rounded-lg p-4 border border-line">
                        <p className="text-xs text-muted">Try asking:</p>
                        <div className="flex flex-wrap gap-2 mt-2 justify-center">
                          {SUGGESTIONS.map((suggestion) => (
                            <button
                              key={suggestion}
                              className="text-xs bg-surface border border-line rounded-full px-3 py-1.5 text-ink/70 hover:bg-accent-soft hover:text-accent hover:border-accent transition-colors"
                              onClick={() => {
                                setInput(suggestion);
                                const inputElement = document.querySelector(
                                  'input[type="text"]',
                                ) as HTMLInputElement;
                                if (inputElement) inputElement.focus();
                              }}
                            >
                              {suggestion}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {isLoading && (
                  <div className="flex flex-col items-end">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] text-muted">Runa</span>
                    </div>
                    <div className="max-w-[70%] px-4 py-2.5 text-sm text-muted bg-surface-hover border border-line rounded-2xl rounded-br-none">
                      <span className="flex items-center gap-2">
                        <span className="animate-pulse">●</span>
                        Thinking...
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="p-4 border-t border-line shrink-0">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    disabled={isLoading || isCreatingNewChat || isRateLimited}
                    placeholder={
                      isRateLimited
                        ? "Rate limited. Please wait..."
                        : isCreatingNewChat
                          ? "Creating new chat..."
                          : "Message Runa..."
                    }
                    className="flex-1 bg-surface-hover rounded-lg px-4 py-2.5 text-sm text-ink outline-none border border-line focus:border-accent transition-colors placeholder:text-muted disabled:opacity-50"
                  />
                  <button
                    onClick={sendMessage}
                    disabled={
                      !input.trim() ||
                      isLoading ||
                      isCreatingNewChat ||
                      isRateLimited
                    }
                    className={`
                      rounded-lg px-4 py-2.5 transition-all shrink-0
                      ${
                        !input.trim() ||
                        isLoading ||
                        isCreatingNewChat ||
                        isRateLimited
                          ? "bg-surface-hover text-muted cursor-not-allowed"
                          : "bg-accent text-white hover:opacity-90"
                      }
                    `}
                  >
                    <Send size={18} />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <p className="text-muted">Select a conversation or</p>
                <button
                  className="text-accent hover:underline mt-2"
                  onClick={createNewChat}
                  disabled={isCreatingNewChat}
                >
                  start a new chat
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex-[2] shrink-0 border-l border-line bg-surface flex items-center justify-center p-4">
          {!imageError ? (
            <img
              src={getExpressionImage(currentExpression)}
              alt={`Runa is ${currentExpression}`}
              className="w-full h-auto object-contain max-h-[85vh] transition-all duration-300"
              onError={() => setImageError(true)}
              loading="lazy"
            />
          ) : (
            <span className="text-8xl animate-bounce">
              {currentExpression.charAt(0)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
