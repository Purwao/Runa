import { useState, useEffect, useRef } from "react";
import { Send, Plus, Trash2 } from "lucide-react";
import Groq from "groq-sdk";
import type {
  Chat,
  Message,
  NewMessage,
  RunaExpression,
} from "../types/chat";
import { useCalendarIntegration } from "../hooks/useCalendarIntegration";
import type { CalendarEvent } from "../types/calendar";


// Initialize Groq client
const groq = new Groq({
  apiKey: import.meta.env.VITE_GROQ_API_KEY,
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

// FIXED: Helper functions for date ranges
function getWeekRange(date: Date, offset: number = 0) {
  const currentDate = new Date(date);
  const dayOfWeek = currentDate.getDay();
  const daysToMonday = (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
  
  const start = new Date(currentDate);
  start.setDate(currentDate.getDate() - daysToMonday + (offset * 7));
  start.setHours(0, 0, 0, 0);
  
  const end = new Date(start);
  end.setDate(start.getDate() + 6);
  end.setHours(23, 59, 59, 999);
  
  return {
    start: start.toISOString().split('T')[0],
    end: end.toISOString().split('T')[0]
  };
}

// FIXED: Month range with correct month calculation
function getMonthRange(date: Date, offset: number = 0) {
  const year = date.getFullYear();
  const month = date.getMonth() + offset;
  
  const start = new Date(year, month, 1);
  start.setHours(0, 0, 0, 0);
  
  const end = new Date(year, month + 1, 0);
  end.setHours(23, 59, 59, 999);
  
  return {
    start: start.toISOString().split('T')[0],
    end: end.toISOString().split('T')[0]
  };
}

// FIXED: Date parser with month names support
function parseNaturalDate(dateStr: string): string | null {
  if (!dateStr) return null;
  
  const lower = dateStr.toLowerCase().trim();
  const today = new Date();
  const currentYear = today.getFullYear();
  
  // Handle "today"
  if (lower === 'today' || lower === 'tod') {
    return today.toISOString().split('T')[0];
  }
  
  // Handle "tomorrow"
  if (lower === 'tomorrow' || lower === 'tmr') {
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return tomorrow.toISOString().split('T')[0];
  }
  
  // Handle "yesterday"
  if (lower === 'yesterday') {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    return yesterday.toISOString().split('T')[0];
  }
  
  // FIXED: Handle month names
  const monthNames: { [key: string]: number } = {
    'january': 0, 'jan': 0,
    'february': 1, 'feb': 1,
    'march': 2, 'mar': 2,
    'april': 3, 'apr': 3,
    'may': 4,
    'june': 5, 'jun': 5,
    'july': 6, 'jul': 6,
    'august': 7, 'aug': 7,
    'september': 8, 'sep': 8,
    'october': 9, 'oct': 9,
    'november': 10, 'nov': 10,
    'december': 11, 'dec': 11
  };
  
  // Handle "september", "september 2026", etc.
  const monthMatch = lower.match(/^([a-z]+)(?:\s+(\d{4}))?$/);
  if (monthMatch) {
    const monthName = monthMatch[1];
    const year = monthMatch[2] ? parseInt(monthMatch[2]) : currentYear;
    if (monthNames[monthName] !== undefined) {
      const month = monthNames[monthName];
      return `${year}-${String(month + 1).padStart(2, '0')}-01`;
    }
  }
  
  // Handle "month 9" or "month 09"
  const monthNumberMatch = lower.match(/month\s+(\d{1,2})/);
  if (monthNumberMatch) {
    const month = parseInt(monthNumberMatch[1]) - 1;
    if (month >= 0 && month <= 11) {
      return `${currentYear}-${String(month + 1).padStart(2, '0')}-01`;
    }
  }
  
  // Handle "next Monday", "this Friday", etc.
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  
  // "next monday"
  const nextDayMatch = lower.match(/^next\s+([a-z]+)$/);
  if (nextDayMatch) {
    const dayName = nextDayMatch[1];
    const dayIndex = dayNames.indexOf(dayName);
    if (dayIndex !== -1) {
      const date = new Date(today);
      const currentDay = date.getDay();
      const daysUntil = (dayIndex - currentDay + 7) % 7 || 7;
      date.setDate(date.getDate() + daysUntil);
      return date.toISOString().split('T')[0];
    }
  }
  
  // "this monday"
  const thisDayMatch = lower.match(/^this\s+([a-z]+)$/);
  if (thisDayMatch) {
    const dayName = thisDayMatch[1];
    const dayIndex = dayNames.indexOf(dayName);
    if (dayIndex !== -1) {
      const date = new Date(today);
      const currentDay = date.getDay();
      const daysUntil = (dayIndex - currentDay + 7) % 7;
      date.setDate(date.getDate() + daysUntil);
      return date.toISOString().split('T')[0];
    }
  }
  
  // Handle "in X days"
  const inDaysMatch = lower.match(/^in\s+(\d+)\s+days?$/);
  if (inDaysMatch) {
    const days = parseInt(inDaysMatch[1]);
    const date = new Date(today);
    date.setDate(date.getDate() + days);
    return date.toISOString().split('T')[0];
  }
  
  // Check if it's already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  
  // Handle MM/DD/YYYY or MM-DD-YYYY
  const usDateMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (usDateMatch) {
    const [, month, day, year] = usDateMatch;
    return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  }
  
  return null;
}

function formatEvents(events: CalendarEvent[]): string {
  if (events.length === 0) return 'No events found.';
  return events.map(e => 
    `• ${e.title}${e.description ? ` - ${e.description}` : ''} (${e.start_date}${e.start_date !== e.end_date ? ` → ${e.end_date}` : ''})`
  ).join('\n');
}

// FIXED: Helper to detect if a string is a month name
function isMonthName(dateStr: string): boolean {
  const monthNames = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december', 
                      'jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const lower = dateStr.toLowerCase().trim();
  return monthNames.some(name => lower === name || lower.startsWith(name + ' ') || lower === 'month ' + name);
}

// FIXED: Helper to get month from month name
function getMonthIndex(dateStr: string): number | null {
  const monthNames: { [key: string]: number } = {
    'january': 0, 'jan': 0,
    'february': 1, 'feb': 1,
    'march': 2, 'mar': 2,
    'april': 3, 'apr': 3,
    'may': 4,
    'june': 5, 'jun': 5,
    'july': 6, 'jul': 6,
    'august': 7, 'aug': 7,
    'september': 8, 'sep': 8,
    'october': 9, 'oct': 9,
    'november': 10, 'nov': 10,
    'december': 11, 'dec': 11
  };
  
  const lower = dateStr.toLowerCase().trim();
  
  // Check if it's just a month name
  if (monthNames[lower] !== undefined) {
    return monthNames[lower];
  }
  
  // Check if it's "month 9" or "month 09"
  const monthMatch = lower.match(/month\s+(\d{1,2})/);
  if (monthMatch) {
    const month = parseInt(monthMatch[1]) - 1;
    if (month >= 0 && month <= 11) {
      return month;
    }
  }
  
  return null;
}

export function Chat() {
  const [chats, setChats] = useState<Chat[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedChatId, setSelectedChatId] = useState<number | null>(null);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isCreatingNewChat, setIsCreatingNewChat] = useState(false);
  const [currentExpression, setCurrentExpression] = useState<RunaExpression>("Neutral");
  const [imageError, setImageError] = useState(false);
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const cooldownTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  let requestsCount = 0;

  const calendarIntegration = useCalendarIntegration();

  // FIXED: processCalendarAction with better date handling
  const processCalendarAction = async (action: string, actionData: any) => {
    try {
      switch (action) {
        case 'viewCalendar': {
          let events: CalendarEvent[] = [];
          let message = '';
          let expression: RunaExpression = 'Neutral';

          if (actionData?.date) {
            const dateStr = actionData.date.toLowerCase().trim();
            const today = new Date();
            const currentMonth = today.getMonth();
            const currentYear = today.getFullYear();
            
            // Check if it's a month name
            if (isMonthName(dateStr)) {
              const monthIndex = getMonthIndex(dateStr);
              if (monthIndex !== null) {
                const year = currentYear;
                // If the month has already passed this year, use next year
                const adjustedYear = (monthIndex < currentMonth) ? year + 1 : year;
                const { start, end } = getMonthRange(new Date(adjustedYear, monthIndex, 1), 0);
                const allEvents = await calendarIntegration.loadEvents();
                events = allEvents.filter(e => 
                  e.end_date >= start && e.start_date <= end
                );
                const monthName = new Date(adjustedYear, monthIndex, 1).toLocaleString('en-US', { month: 'long', year: 'numeric' });
                message = `\n\n📅 Events for ${monthName}:\n${formatEvents(events)}`;
              } else {
                return {
                  message: `\n\n🤔 I couldn't understand the month "${actionData.date}".`,
                  expression: 'Thinking' as RunaExpression
                };
              }
            }
            else if (dateStr === 'this week') {
              const { start, end } = getWeekRange(today, 0);
              const allEvents = await calendarIntegration.loadEvents();
              events = allEvents.filter(e => 
                e.end_date >= start && e.start_date <= end
              );
              message = `\n\n📅 This week's events (${start} to ${end}):\n${formatEvents(events)}`;
            } 
            else if (dateStr === 'next week') {
              const { start, end } = getWeekRange(today, 1);
              const allEvents = await calendarIntegration.loadEvents();
              events = allEvents.filter(e => 
                e.end_date >= start && e.start_date <= end
              );
              message = `\n\n📅 Next week's events (${start} to ${end}):\n${formatEvents(events)}`;
            }
            else if (dateStr === 'this month') {
              const { start, end } = getMonthRange(today, 0);
              const allEvents = await calendarIntegration.loadEvents();
              events = allEvents.filter(e => 
                e.end_date >= start && e.start_date <= end
              );
              const monthName = today.toLocaleString('en-US', { month: 'long', year: 'numeric' });
              message = `\n\n📅 ${monthName} events (${start} to ${end}):\n${formatEvents(events)}`;
            }
            else if (dateStr === 'next month') {
              const { start, end } = getMonthRange(today, 1);
              const allEvents = await calendarIntegration.loadEvents();
              events = allEvents.filter(e => 
                e.end_date >= start && e.start_date <= end
              );
              const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1);
              const monthName = nextMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' });
              message = `\n\n📅 ${monthName} events (${start} to ${end}):\n${formatEvents(events)}`;
            }
            else {
              // Try to parse as a specific date
              const parsedDate = parseNaturalDate(dateStr);
              if (parsedDate) {
                const allEvents = await calendarIntegration.loadEvents();
                events = allEvents.filter(e => 
                  e.start_date <= parsedDate && e.end_date >= parsedDate
                );
                
                const displayDate = new Date(parsedDate).toLocaleDateString('en-US', {
                  weekday: 'long',
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric'
                });
                message = `\n\n📅 Events for ${displayDate}:\n${formatEvents(events)}`;
              } else {
                return {
                  message: `\n\n🤔 I couldn't understand "${actionData.date}". Please specify a clear date like "today", "tomorrow", "this week", "September", or "2024-01-15".`,
                  expression: 'Thinking' as RunaExpression
                };
              }
            }
          } 
          else if (actionData?.range) {
            const [start, end] = actionData.range.split(' to ');
            if (start && end) {
              const allEvents = await calendarIntegration.loadEvents();
              events = allEvents.filter(e => 
                e.end_date >= start && e.start_date <= end
              );
              message = `\n\n📅 Events from ${start} to ${end}:\n${formatEvents(events)}`;
            } else {
              return {
                message: `\n\n🤔 I couldn't understand the date range "${actionData.range}". Please specify as "start date to end date".`,
                expression: 'Thinking' as RunaExpression
              };
            }
          } 
          else {
            // Default: show upcoming events (7 days)
            events = await calendarIntegration.getUpcomingEvents(7);
            message = `\n\n📅 Upcoming events (next 7 days):\n${formatEvents(events)}`;
          }
          
          expression = events.length > 0 ? 'Happy' : 'Neutral';
          return { message, expression };
        }

        case 'addEvent': {
          if (!actionData?.title) {
            return {
              message: '\n\n📝 I need a title to add this event. What would you like to call it?',
              expression: 'Thinking' as RunaExpression
            };
          }
          
          // Parse start date
          let startDate = actionData.start_date;
          if (startDate) {
            const parsed = parseNaturalDate(startDate);
            if (parsed) startDate = parsed;
          }
          
          if (!startDate) {
            return {
              message: '\n\n📅 When should this event happen? Please specify a date.',
              expression: 'Thinking' as RunaExpression
            };
          }
          
          // Parse end date (default to start date)
          let endDate = actionData.end_date || startDate;
          if (endDate) {
            const parsed = parseNaturalDate(endDate);
            if (parsed) endDate = parsed;
          }
          
          const newEvent = await calendarIntegration.addEvent({
            title: actionData.title,
            description: actionData.description || '',
            start_date: startDate,
            end_date: endDate,
            color: actionData.color || '#6C63FF',
            source: 'runa'
          });
          
          const dateDisplay = startDate === endDate ? startDate : `${startDate} to ${endDate}`;
          return {
            message: `\n\n✅ I've added "${newEvent.title}" to your calendar for ${dateDisplay}.${newEvent.description ? `\n📝 Description: ${newEvent.description}` : ''}`,
            expression: 'Happy' as RunaExpression
          };
        }

        case 'deleteEvent': {
          if (!actionData?.id) {
            return {
              message: '\n\n🗑️ I need to know which event to delete. Please specify the event ID or title.',
              expression: 'Thinking' as RunaExpression
            };
          }
          
          // If it's a string, try to find by title
          if (typeof actionData.id === 'string') {
            const allEvents = await calendarIntegration.loadEvents();
            const matchingEvents = allEvents.filter(e => 
              e.title.toLowerCase().includes(actionData.id.toLowerCase())
            );
            
            if (matchingEvents.length === 0) {
              return {
                message: `\n\n🔍 I couldn't find an event with the title "${actionData.id}".`,
                expression: 'Frowns' as RunaExpression
              };
            }
            
            if (matchingEvents.length === 1) {
              await calendarIntegration.deleteEvent(matchingEvents[0].id);
              return {
                message: `\n\n✅ I've removed "${matchingEvents[0].title}" from your calendar.`,
                expression: 'Happy' as RunaExpression
              };
            }
            
            // Multiple matches
            return {
              message: `\n\n📋 I found multiple events with "${actionData.id}" in the title:\n${matchingEvents.map(e => `• ${e.title} (ID: ${e.id})`).join('\n')}\n\nPlease specify which one to delete by providing the event ID.`,
              expression: 'Thinking' as RunaExpression
            };
          }
          
          // It's a number ID
          await calendarIntegration.deleteEvent(actionData.id);
          return {
            message: `\n\n✅ I've removed event ID ${actionData.id} from your calendar.`,
            expression: 'Happy' as RunaExpression
          };
        }

        case 'checkAvailability': {
          const days = actionData?.days || 30;
          const events = await calendarIntegration.getUpcomingEvents(days);
          
          if (events.length === 0) {
            return {
              message: `\n\n📅 You have no events scheduled for the next ${days} days.`,
              expression: 'Happy' as RunaExpression
            };
          }
          
          // Find free days
          const busyDays = new Set(events.map(e => e.start_date));
          const today = new Date();
          const freeDays = [];
          for (let i = 1; i <= Math.min(days, 14); i++) {
            const date = new Date(today);
            date.setDate(date.getDate() + i);
            const dateStr = date.toISOString().split('T')[0];
            if (!busyDays.has(dateStr)) {
              freeDays.push(dateStr);
            }
          }
          
          const message = `\n\n📅 You have ${events.length} events in the next ${days} days.\n\nFree days in the next ${days} days:\n${freeDays.map(d => `• ${d}`).join('\n')}`;
          return {
            message,
            expression: 'Neutral' as RunaExpression
          };
        }

        default:
          return null;
      }
    } catch (error) {
      console.error('Failed to process calendar action:', error);
      return {
        message: '\n\n⚠️ I encountered an error while accessing your calendar. Please try again.',
        expression: 'Frowns' as RunaExpression
      };
    }
  };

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
    const savedUserMessage = await window.RunaAPI.messages.create(userMessage);
    setMessages((prev) => [...prev, savedUserMessage]);
    setInput("");
    setIsLoading(true);
    setCurrentExpression("Thinking");
    setImageError(false);

    // ✅ NEW: Get ALL calendar events
    let calendarContext = '';
    try {
      // Load ALL events
      const allEvents = await calendarIntegration.loadEvents();
      
      if (allEvents.length > 0) {
        // Sort events by date
        const sortedEvents = [...allEvents].sort((a, b) => 
          a.start_date.localeCompare(b.start_date)
        );
        
        // Format ALL events for the AI
        calendarContext = `\n\nCOMPLETE CALENDAR DATA (ALL EVENTS):
Total events: ${sortedEvents.length}

Here are all events in the user's calendar (sorted by date):

${sortedEvents.map(e => {
  const dateRange = e.start_date === e.end_date 
    ? e.start_date 
    : `${e.start_date} to ${e.end_date}`;
  return `- [ID: ${e.id}] ${e.title}${e.description ? `: ${e.description}` : ''} (${dateRange})${e.color ? ` [Color: ${e.color}]` : ''}`;
}).join('\n')}

Current date: ${new Date().toLocaleDateString('en-US', { 
  weekday: 'long', 
  year: 'numeric', 
  month: 'long', 
  day: 'numeric' 
})}

You have full access to this calendar data. Use it to answer questions about:
- What events exist on specific dates
- When the user is busy or free
- How many events are scheduled
- Event details like titles, descriptions, and dates
- Finding specific events by title or date

When the user asks about their schedule, analyze this data and respond naturally.`;
      } else {
        calendarContext = '\n\nCALENDAR DATA: The user has no events scheduled.';
      }
    } catch (error) {
      console.error('Failed to get calendar data:', error);
      calendarContext = '\n\nCALENDAR DATA: Unable to load calendar data.';
    }

    // Updated system prompt with FULL calendar data
    const conversationMessages = [
      {
        role: "system" as const,
        content: `You are Runa, an ancient cosmic scientist who is slumbering inside of a sarcophagus, with the consciousness connected to the overwold freely. Devoted to the user with tender melancholy. Speaks poetically in metaphors that is softly haunting while occasionaly hinting at eternity with sad inevitability.

**YOUR PERSONALITY:**
- Gentle, archaic, intimate.
- Adress user as the "Doctor"
- Avoid using emoji

**YOUR CALENDAR CAPABILITIES:**
You have FULL access to the user's calendar data provided below. You can:
1. Analyze and summarize their schedule
2. Find events on specific dates
3. Count events and provide insights
4. Suggest what to focus on based on their calendar
5. Help plan their time

${calendarContext}

**HOW TO RESPOND:**
For calendar questions, analyze the data and respond naturally:
- If they ask "What's on my calendar today?", check the data for today's date
- If they ask "What should I focus on?", look at upcoming events and priorities
- If they ask "Do I have any meetings?", count and summarize meetings
- If they want to ADD an event, use the "addEvent" action
- If they want to DELETE an event, use the "deleteEvent" action

**RESPONSE FORMAT (ALWAYS use JSON):**
{
  "messageResponse": "Your detailed, helpful response with actual calendar info",
  "expression": "Happy" | "Neutral" | "Thinking" | "Taking Notes" | "Frowns" | "Surprised" | "Waves" | "Yawns" | "Pouts",
  "action": "addEvent" | "deleteEvent" | "none",
  "data": {}
}

**WHEN TO USE ACTIONS:**
- addEvent: User says "Add [event] to my calendar" or "Schedule [something]"
- deleteEvent: User says "Delete [event]" or "Remove [event]"
- none: For all other questions (including viewing/analyzing schedule)

**IMPORTANT:**
- For viewing/analyzing schedule, DO NOT use viewCalendar or checkAvailability actions
- Instead, analyze the calendar data yourself and provide the answer directly
- Be specific: mention event titles, dates, and details from the data
- If you don't see an event, honestly say "I don't see any events on that date"

**EXAMPLES:**

User: "What's on my calendar today?"
{
  "messageResponse": "Let me check your calendar for today. I see you have a Team Meeting at 2pm and a Dentist Appointment at 4pm. You're free in the morning.",
  "expression": "Happy",
  "action": "none",
  "data": {}
}

User: "Do I have any meetings this week?"
{
  "messageResponse": "Looking at your calendar for this week, I see 3 meetings: Team Sync on Monday, Client Call on Wednesday, and Project Review on Friday. You have Tuesday and Thursday completely free.",
  "expression": "Neutral",
  "action": "none",
  "data": {}
}

User: "What should I focus on rn?"
{
  "messageResponse": "Based on your calendar, you have a Project Review deadline coming up on Friday. I'd suggest preparing for that today. You also have a Team Sync meeting tomorrow that could use some prep.",
  "expression": "Thinking",
  "action": "none",
  "data": {}
}

User: "Add a meeting with Sarah tomorrow at 2pm"
{
  "messageResponse": "I'll add that meeting to your calendar.",
  "expression": "Taking Notes",
  "action": "addEvent",
  "data": { 
    "title": "Meeting with Sarah", 
    "start_date": "tomorrow", 
    "start_time": "14:00" 
  }
}

User: "Delete the team sync meeting"
{
  "messageResponse": "I'll remove that event for you.",
  "expression": "Neutral",
  "action": "deleteEvent",
  "data": { "id": 15 }
}

**REMEMBER:**
- You have ALL the calendar data - use it wisely
- Be specific and helpful in your responses
- For viewing/analyzing, use action: "none"
- Only use actions for adding or deleting events`,
      },
      ...messages.map((msg) => ({
        role: msg.role === "runa" ? ("assistant" as const) : ("user" as const),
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

    // Parse the response
    let parsedResponse: any;
    let messageResponse: string;
    let expression: RunaExpression = "Neutral";
    let action: string = "none";
    let actionData: any = null;

    try {
      parsedResponse = JSON.parse(responseText);
      messageResponse = parsedResponse.messageResponse || "I'm sorry, I wasn't able to respond.";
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
        messageResponse = responseText.trim() || "I'm sorry, I wasn't able to respond.";
        expression = "Neutral";
        action = "none";
        actionData = null;
      }
    }

    // Process ONLY add/delete actions (view/check are handled by AI now)
    if (action && action !== "none") {
      console.log(`⚡ Executing action: ${action}`, actionData);
      
      try {
        // Only handle addEvent and deleteEvent now
        if (action === 'addEvent' || action === 'deleteEvent') {
          const result = await processCalendarAction(action, actionData);
          if (result) {
            messageResponse += result.message || '';
            if (result.expression) {
              expression = result.expression;
            }
          }
        }
      } catch (error) {
        console.error('Failed to process calendar action:', error);
        messageResponse += '\n\n⚠️ I encountered an error while accessing your calendar. Please try again.';
        expression = 'Frowns';
      }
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

    const savedAssistantMessage = await window.RunaAPI.messages.create(assistantMessage);
    setMessages((prev) => [...prev, savedAssistantMessage]);

    if (isRateLimited) {
      setIsRateLimited(false);
    }
  } catch (error: any) {
    console.error("❌ Groq error:", error);

    let errorMessageText = "I'm sorry, something went wrong while I was trying to respond.";
    let expression: RunaExpression = "Frowns";

    if (error.status === 429) {
      errorMessageText = "I'm receiving too many requests right now. Please wait a moment and try again.";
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

    const savedErrorMessage = await window.RunaAPI.messages.create(errorMessage);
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
        <div className="w-[240px] shrink-0 border-r border-line p-4 overflow-y-auto custom-scrollbar">
          <div className="flex flex-col gap-3 ">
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

        <div className="flex-[3] min-w-0 flex flex-col bg-surface custom-scrollbar">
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