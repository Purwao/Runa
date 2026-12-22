import { useState, useEffect, useRef } from "react";
import { Send, Plus, Trash2, Search, PanelLeftClose, PanelLeftOpen, BookOpenText, MessagesSquare } from "lucide-react";
import type {
  Chat,
  Message,
  NewMessage,
  RunaExpression,
} from "../types/chat";
import { useCalendarIntegration } from "../hooks/useCalendarIntegration";
import type { CalendarEvent } from "../types/calendar";
import { DEFAULT_CALENDAR_COLOR, getCalendarColorName } from "../types/calendarColors";
import { buildChatbotSystemPrompt } from "../prompts/chatbotSystemPrompt";
import { Companion } from "../components/Companion";
import { DialogueText } from "../components/DialogueText";


const SHOW_COMPANION = false;

// Request queue for rate limiting
let requestQueue: Array<() => Promise<any>> = [];
let isProcessingQueue = false;
let lastRequestTime = 0;
const MIN_REQUEST_INTERVAL = 2000;
// Keep requests from growing without bound as a conversation gets longer.
const CHAT_HISTORY_MESSAGE_LIMIT = 5;

function formatLocalDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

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
    start: formatLocalDate(start),
    end: formatLocalDate(end)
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
    start: formatLocalDate(start),
    end: formatLocalDate(end)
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
    return formatLocalDate(today);
  }
  
  // Handle "tomorrow"
  if (lower === 'tomorrow' || lower === 'tmr') {
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return formatLocalDate(tomorrow);
  }
  
  // Handle "yesterday"
  if (lower === 'yesterday') {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    return formatLocalDate(yesterday);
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

  const dateFromParts = (year: number, month: number, day: number): string | null => {
    const date = new Date(year, month, day);
    return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
      ? formatLocalDate(date)
      : null;
  };

  // Normalize dates the model commonly returns, such as "December 19, 2026"
  // and "19th of December", before an event reaches storage.
  const monthFirstDate = lower.match(/^([a-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?$/);
  if (monthFirstDate && monthNames[monthFirstDate[1]] !== undefined) {
    return dateFromParts(Number(monthFirstDate[3] || currentYear), monthNames[monthFirstDate[1]], Number(monthFirstDate[2]));
  }
  const dayFirstDate = lower.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([a-z]+)(?:,?\s+(\d{4}))?$/);
  if (dayFirstDate && monthNames[dayFirstDate[2]] !== undefined) {
    return dateFromParts(Number(dayFirstDate[3] || currentYear), monthNames[dayFirstDate[2]], Number(dayFirstDate[1]));
  }
  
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
      return formatLocalDate(date);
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
      return formatLocalDate(date);
    }
  }
  
  // Handle "in X days"
  const inDaysMatch = lower.match(/^in\s+(\d+)\s+days?$/);
  if (inDaysMatch) {
    const days = parseInt(inDaysMatch[1]);
    const date = new Date(today);
    date.setDate(date.getDate() + days);
    return formatLocalDate(date);
  }
  
  // Check if it's already YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const [year, month, day] = dateStr.split('-').map(Number);
    return dateFromParts(year, month - 1, day);
  }
  
  // Handle MM/DD/YYYY or MM-DD-YYYY
  const usDateMatch = dateStr.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (usDateMatch) {
    const [, month, day, year] = usDateMatch;
    return dateFromParts(Number(year), Number(month) - 1, Number(day));
  }
  
  return null;
}

function formatEvents(events: CalendarEvent[]): string {
  if (events.length === 0) return 'No events found.';
  const displayDate = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
  return events.map(e => {
    const dates = e.start_date === e.end_date ? displayDate(e.start_date) : `${displayDate(e.start_date)} → ${displayDate(e.end_date)}`;
    return `• ${e.title}${e.description ? ` - ${e.description}` : ''} (${dates}${e.start_time ? ` at ${e.start_time}${e.end_time ? `–${e.end_time}` : ''}` : ''})`;
  }).join('\n');
}

function makeChatTitle(message: string): string {
  const cleaned = message.replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
  if (cleaned.length <= 48) return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  const cutoff = cleaned.lastIndexOf(" ", 48);
  const title = cleaned.slice(0, cutoff > 24 ? cutoff : 48).trimEnd();
  return `${title.charAt(0).toUpperCase()}${title.slice(1)}…`;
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
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth >= 900);
  const [conversationSearch, setConversationSearch] = useState("");

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const userScrolledUpRef = useRef(false);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const cooldownTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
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
                
                const displayDate = new Date(`${parsedDate}T00:00:00`).toLocaleDateString('en-US', {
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
          const rawStartDate = actionData.start_date;
          const startDate = typeof rawStartDate === 'string'
            ? parseNaturalDate(rawStartDate) || rawStartDate
            : rawStartDate;
          if (typeof startDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
            return {
              message: '',
              expression: 'Thinking' as RunaExpression
            };
          }
          
          // Parse end date (default to start date)
          const rawEndDate = actionData.end_date || startDate;
          const endDate = typeof rawEndDate === 'string'
            ? parseNaturalDate(rawEndDate) || rawEndDate
            : rawEndDate;
          if (typeof endDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
            return { message: '', expression: 'Thinking' as RunaExpression };
          }
          
          await calendarIntegration.addEvent({
            title: actionData.title,
            description: actionData.description || '',
            start_date: startDate,
            end_date: endDate,
            start_time: actionData.start_time || null,
            end_time: actionData.end_time || null,
            color: typeof actionData.color === "string" && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(actionData.color)
              ? actionData.color
              : DEFAULT_CALENDAR_COLOR,
            source: 'runa'
          });
          
          return {
            message: '',
            expression: 'Happy' as RunaExpression
          };
        }

        case 'updateEvent': {
          if (actionData?.id === undefined || actionData?.id === null) {
            return {
              message: '\n\nWhich calendar event would you like me to edit? Give me its title or ID.',
              expression: 'Thinking' as RunaExpression,
            };
          }

          const allEvents = await calendarIntegration.loadEvents();
          const matchingEvents = allEvents.filter((event) =>
            typeof actionData.id === 'number'
              ? event.id === actionData.id
              : event.title.toLowerCase().includes(String(actionData.id).toLowerCase()),
          );

          if (matchingEvents.length === 0) {
            return {
              message: `\n\nI couldn't find a calendar event matching "${actionData.id}".`,
              expression: 'Frowns' as RunaExpression,
            };
          }
          if (matchingEvents.length > 1) {
            return {
              message: `\n\nI found a few events matching "${actionData.id}": ${matchingEvents.slice(0, 5).map((event) => `${event.title} (ID: ${event.id})`).join(', ')}. Which one should I edit?`,
              expression: 'Thinking' as RunaExpression,
            };
          }

          const event = matchingEvents[0];
          const rawStartDate = actionData.start_date || event.start_date;
          const startDate = typeof rawStartDate === 'string'
            ? parseNaturalDate(rawStartDate) || rawStartDate
            : rawStartDate;
          const rawEndDate = actionData.end_date
            ? actionData.end_date
            : actionData.start_date && event.end_date === event.start_date
              ? startDate
              : event.end_date;
          const endDate = typeof rawEndDate === 'string'
            ? parseNaturalDate(rawEndDate) || rawEndDate
            : rawEndDate;
          if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate)) {
            return { message: '', expression: 'Thinking' as RunaExpression };
          }
          const updatedEvent = await window.RunaAPI.calendar.updateEvent(event.id, {
            title: typeof actionData.title === 'string' ? actionData.title : event.title,
            description: typeof actionData.description === 'string' ? actionData.description : event.description || '',
            start_date: startDate,
            end_date: endDate,
            start_time: actionData.start_time !== undefined ? actionData.start_time : event.start_time,
            end_time: actionData.end_time !== undefined ? actionData.end_time : event.end_time,
            color: typeof actionData.color === 'string' && /^#(?:[\da-f]{3}|[\da-f]{6})$/i.test(actionData.color)
              ? actionData.color
              : event.color || DEFAULT_CALENDAR_COLOR,
            source: event.source || 'runa',
          });
          return {
            message: `\n\nUpdated "${updatedEvent.title}" on your calendar.`,
            expression: 'Happy' as RunaExpression,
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
            const dateStr = formatLocalDate(date);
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

  const processTaskAction = async (action: string, actionData: any) => {
    const taskApi = (window as any).RunaAPI?.tasks;
    if (!taskApi) throw new Error('Tasks are unavailable');
    if (action === 'createTask') {
      if (!actionData?.title?.trim()) return { message: '\n\nWhat should I call the task?', expression: 'Thinking' as RunaExpression };
      const rawDueDate = actionData.due_date || null;
      const dueDate = typeof rawDueDate === 'string'
        ? parseNaturalDate(rawDueDate) || rawDueDate
        : rawDueDate;
      if (dueDate && !/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { message: '', expression: 'Thinking' as RunaExpression };
      const task = await taskApi.create({ title: actionData.title, due_date: dueDate, priority: actionData.priority || 'medium' });
      const due = task.due_date ? ` · ${new Date(`${task.due_date}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}` : '';
      return { message: `\n\n**${task.title}**${due} · ${task.priority} priority`, expression: 'Happy' as RunaExpression };
    }
    if (action === 'completeTask') {
      const tasks = await taskApi.getAll();
      const requested = actionData?.task_id ?? actionData?.title;
      const matches = tasks.filter((task: { id: number; title: string; completed: number }) => !task.completed && (typeof requested === 'number' ? task.id === requested : task.title.toLowerCase().includes(String(requested ?? '').toLowerCase())));
      if (!requested || matches.length === 0) return { message: '\n\nI couldn’t find an open task matching that. Which one did you mean?', expression: 'Thinking' as RunaExpression };
      if (matches.length > 1) return { message: `\n\nI found a few tasks that could match: ${matches.slice(0, 4).map((task: { title: string }) => task.title).join(', ')}. Which should I mark done?`, expression: 'Thinking' as RunaExpression };
      const task = await taskApi.update(matches[0].id, { completed: true });
      return { message: `\n\nMarked **${task.title}** complete.`, expression: 'Happy' as RunaExpression };
    }
    return null;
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
      userScrolledUpRef.current = false;
      setMessages(data);

      const lastMessage = data[data.length - 1];
      if (lastMessage?.expression) {
        setCurrentExpression(lastMessage.expression);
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
    if (messagesEndRef.current && !userScrolledUpRef.current) {
      messagesEndRef.current.scrollTop = messagesEndRef.current.scrollHeight;
    }

    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.expression) {
      setCurrentExpression(lastMessage.expression);
    }
  }, [messages]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 899px)");
    const collapseHistory = (event: MediaQueryListEvent) => {
      if (event.matches) setSidebarOpen(false);
    };
    if (media.matches) setSidebarOpen(false);
    media.addEventListener("change", collapseHistory);
    return () => media.removeEventListener("change", collapseHistory);
  }, []);

  useEffect(() => {
    const textarea = composerRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const maxHeight = parseFloat(getComputedStyle(textarea).fontSize) * 9.9;
    textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [input]);

  useEffect(() => {
    return () => {
      if (cooldownTimeoutRef.current) {
        clearTimeout(cooldownTimeoutRef.current);
      }
    };
  }, []);

  const createNewChat = async (firstMessage?: string) => {
    try {
      setIsCreatingNewChat(true);
      const newChat = await window.RunaAPI.chats.create({
        title: firstMessage ? makeChatTitle(firstMessage) : "New conversation",
      });

      setChats((prev) => [newChat, ...prev]);
      setSelectedChatId(newChat.id);
      setMessages([]);
      setCurrentExpression("Neutral");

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
      }
    } catch (error) {
      console.error("Failed to delete chat:", error);
    }
  };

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
      chatId = await createNewChat(text);
    } catch (error) {
      console.error("Failed to create new chat:", error);
      return;
    }
  }
  if (chatId === null) return;

  const userMessage: NewMessage = {
    chatId,
    role: "user",
    text,
    expression: null,
  };

  try {
    const selectedChat = chats.find((chat) => chat.id === chatId);
    if (
      messages.length === 0 &&
      selectedChat &&
      (/^Chat\s+\d+$/i.test(selectedChat.title) || selectedChat.title === "New conversation")
    ) {
      const updatedChat = await window.RunaAPI.chats.update(chatId, makeChatTitle(text));
      setChats((previous) => previous.map((chat) => chat.id === chatId ? updatedChat : chat));
    }

    const savedUserMessage = await window.RunaAPI.messages.create(userMessage);
    setMessages((prev) => [...prev, savedUserMessage]);
    setInput("");
    setIsLoading(true);
    setCurrentExpression("Thinking");

    const now = new Date();
    const localDate = formatLocalDate(now);
    const currentDateContext = `\n\nCURRENT LOCAL DATE AND TIME (authoritative):\nISO date: ${localDate}\nLocal time: ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })}`;

    // Load all calendar events for the assistant context.
    let calendarContext = '';
    try {
      // Load ALL events
      const allEvents = await calendarIntegration.loadEvents();
      
      if (allEvents.length > 0) {
        // Sort events by date
        const sortedEvents = [...allEvents].sort((a, b) =>
          a.start_date.localeCompare(b.start_date) ||
          (a.start_time || "00:00").localeCompare(b.start_time || "00:00")
        );
        
        // Format ALL events for the AI
        calendarContext = `\n\nCOMPLETE CALENDAR DATA (ALL EVENTS):
Total events: ${sortedEvents.length}

Here are all events in the user's calendar (sorted by date):

${sortedEvents.map(e => {
  const dateRange = e.start_date === e.end_date ? e.start_date : `${e.start_date} to ${e.end_date}`;
  const timeRange = e.start_time
    ? `, ${e.start_time}${e.end_time ? `–${e.end_time}` : ''}`
    : '';
  return `- [ID: ${e.id}] ${e.title}${e.description ? `: ${e.description}` : ''} (${dateRange}${timeRange}) [Color: ${getCalendarColorName(e.color)}${e.color ? `, ${e.color}` : ''}]`;
}).join('\n')}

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

    let taskContext = '\n\nTASKS: Unable to load task data.';
    try {
      const tasks = await (window as any).RunaAPI?.tasks?.getAll();
      taskContext = tasks?.length
        ? `\n\nOPEN TASKS:\n${tasks.filter((task: { completed: number }) => !task.completed).map((task: { id: number; title: string; due_date: string | null; priority: string }) => `- [ID: ${task.id}] ${task.title}${task.due_date ? ` (due ${task.due_date})` : ''} [${task.priority} priority]`).join('\n') || 'No open tasks.'}`
        : '\n\nTASKS: No open tasks.';
    } catch (error) {
      console.error('Failed to get task data:', error);
    }

    // Updated system prompt with FULL calendar data
    const conversationMessages = [
      {
        role: "system" as const,
      content: buildChatbotSystemPrompt(`${currentDateContext}${calendarContext}`, taskContext),
      },
      ...messages.slice(-CHAT_HISTORY_MESSAGE_LIMIT).map((msg) => ({
        role: msg.role === "runa" ? ("assistant" as const) : ("user" as const),
        content: msg.text,
      })),
      { role: "user" as const, content: text },
    ];

    // Use JSON mode
    const chatCompletion = await queueRequest(async () => {
      return await window.RunaAPI.ai.complete(conversationMessages, {
        temperature: 0.6,
        max_tokens: 2048,
        top_p: 0.95,
        stream: false,
        response_format: { type: "json_object" },
      });
    });

    const responseText = chatCompletion.choices[0]?.message?.content || "";

    const provider = chatCompletion.provider || "AI provider";
    console.info(`[AI] Reply received from ${provider}.`);

    // Parse the response
    let parsedResponse: any;
    let messageResponse: string;
    let expression: RunaExpression = "Neutral";
    let action: string = "none";
    let actionData: any = null;

    try {
      parsedResponse = JSON.parse(responseText);
      messageResponse = typeof parsedResponse.messageResponse === 'string' ? parsedResponse.messageResponse : '';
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

    // Apply structured actions before confirming them in the dialogue.
    const listedActions: Array<{ action: string; data: any }> = Array.isArray(parsedResponse?.actions)
      ? parsedResponse.actions
      : [];
    const requestedActions = listedActions.length > 0
      ? listedActions
      : action && action !== 'none' ? [{ action, data: actionData }] : [];
    for (const requested of requestedActions) {
      if (!requested?.action || requested.action === 'none') continue;
      console.log(`⚡ Executing action: ${requested.action}`, requested.data);
      try {
        if (['addEvent', 'updateEvent', 'deleteEvent'].includes(requested.action)) {
          await processCalendarAction(requested.action, requested.data);
        } else if (['createTask', 'completeTask'].includes(requested.action)) {
          await processTaskAction(requested.action, requested.data);
        }
      } catch (error) {
        console.error('Failed to process assistant action:', error);
      }
    }

    setCurrentExpression(expression);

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
    const errorDetails = typeof error?.message === "string" ? error.message : "Unknown provider error";
    const detectedProvider = error?.provider
      || (/gemini|generativelanguage|google ai|models\/gemini/i.test(errorDetails) ? "Gemini" : /groq/i.test(errorDetails) ? "Groq" : "Unknown");
    console.error("[AI] Chat request failed.", {
      provider: detectedProvider,
      status: error?.status,
      message: errorDetails,
    });

    let errorMessageText = "I'm sorry, something went wrong while I was trying to respond.";
    let expression: RunaExpression = "Frowns";

    if (errorDetails.startsWith("Groq fallback failed:")) {
      errorMessageText = "Gemini reached its usage limit, and Groq could not provide the fallback response. Please check both providers and try again.";
    } else if (errorDetails.startsWith("Gemini failed:")) {
      errorMessageText = "Gemini couldn't generate a reply. Please try again later or check the Gemini API settings.";
    } else if (errorDetails.startsWith("Groq failed:")) {
      errorMessageText = "Groq couldn't generate a reply. Please check the Groq API settings and try again.";
    } else if (error.status === 429) {
      errorMessageText = `${detectedProvider} is receiving too many requests right now. Please wait a moment and try again.`;
      expression = "Thinking";
      setIsRateLimited(true);

      if (cooldownTimeoutRef.current) {
        clearTimeout(cooldownTimeoutRef.current);
      }
      cooldownTimeoutRef.current = setTimeout(() => {
        setIsRateLimited(false);
        console.log("✅ Rate limit cooldown complete");
      }, 5000);
    } else if (detectedProvider === "Gemini") {
      errorMessageText = "Gemini couldn't generate a reply. Check the Gemini model setting and API key, then try again.";
    } else if (detectedProvider === "Groq") {
      errorMessageText = "Groq couldn't generate a reply. Check the Groq model setting and API key, then try again.";
    }

    setCurrentExpression(expression);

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
  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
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

  const filteredGroups = Object.entries(groupedChats)
    .map(([date, items]) => [date, items.filter((chat) => chat.title.toLowerCase().includes(conversationSearch.toLowerCase()))] as const)
    .filter(([, items]) => items.length > 0);
  const visibleMessages = messages;

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="text-muted">Loading conversations...</div>
      </div>
    );
  }

  return (
    <div className={`chat-workspace ${focusMode ? "chat-focus-mode" : ""}`}>
      <div className="chat-topbar">
        <div className="flex items-center gap-2">
          <button className="chat-icon-button" aria-label={sidebarOpen ? "Hide conversations" : "Show conversations"} onClick={() => setSidebarOpen((open) => !open)}>
            {sidebarOpen ? <PanelLeftClose size={16} /> : <PanelLeftOpen size={16} />}
          </button>
          <div className="chat-heading">
          <h1 className="text-[16px] font-semibold tracking-[-0.02em] text-ink">
            {selectedChat?.title || "Chats"}
          </h1>
          <p className="text-[12px] text-muted">
            {isLoading ? "Runa is thinking…" : "A little space to think things through"}
          </p>
          </div>
        </div>

        <div className="chat-header-actions">
        {SHOW_COMPANION && <button className={`chat-mode-button ${focusMode ? "is-active" : ""}`} onClick={() => setFocusMode((mode) => !mode)} title="Toggle companion"><BookOpenText size={14} />Companion</button>}
        <button className="chat-mode-button" onClick={() => setSidebarOpen((open) => !open)} title="Toggle conversation history"><MessagesSquare size={14} />History</button>
        <button
          className="chat-new-button-primary h-8 rounded-md px-3 text-[12px] transition-colors flex items-center gap-1.5"
          onClick={() => createNewChat()}
          disabled={isCreatingNewChat}
        >
          <Plus size={16} />
          {isCreatingNewChat ? "Creating..." : "New conversation"}
        </button>
        </div>
      </div>

      <div className="chat-body">
        {sidebarOpen && <div className="chat-conversations custom-scrollbar">
          <label className="chat-search"><Search size={14} /><input aria-label="Search conversations" value={conversationSearch} onChange={(e) => setConversationSearch(e.target.value)} placeholder="Find a conversation" /></label>
          <div className="chat-conversation-groups">
            {filteredGroups.length > 0 ? (
              filteredGroups.map(([dateKey, dateChats]) => (
                <div key={dateKey}>
                  <p className="chat-date-heading">
                    {dateKey}
                  </p>
                  <div className="flex flex-col gap-1">
                    {dateChats.map((chat) => (
                      <div
                        key={chat.id}
                        className={`
                          chat-conversation-item w-full text-left px-2.5 py-2 rounded-md transition-colors
                          flex items-center justify-between group cursor-pointer
                          ${
                            selectedChatId === chat.id
                              ? "is-selected bg-accent-soft text-ink"
                              : "text-ink"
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
                          aria-label="Delete conversation"
                          className="chat-delete-button"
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
                {conversationSearch ? "No matches" : "No conversations yet"}
                <br />
                <button
                  className="text-accent hover:underline mt-2"
                  onClick={() => createNewChat()}
                  disabled={isCreatingNewChat}
                >
                  Start a new chat
                </button>
              </div>
            )}
          </div>
        </div>}

        <div className="chat-dialogue-column">
          {selectedChat ? (
            <>
              <div
                className="chat-transcript custom-scrollbar"
                ref={messagesEndRef}
                onScroll={(event) => {
                  const element = event.currentTarget;
                  userScrolledUpRef.current = element.scrollHeight - element.scrollTop - element.clientHeight > 40;
                }}
              >
                {messages.length > 0 ? (
                  visibleMessages.map((message) => {
                    const isAssistant = message.role === "runa";
                    return (
                      <div
                        key={message.id}
                        className={`dialogue-entry ${isAssistant ? "dialogue-runa" : "dialogue-user"}`}
                      >
                        <div className="dialogue-copy">
                          <DialogueText text={message.text} />
                        </div>
                        <time className="dialogue-timestamp" dateTime={message.created_at}>
                          {new Date(message.created_at).toLocaleTimeString(undefined, {
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </time>
                      </div>
                    );
                  })
                ) : (
                  <div className="chat-empty-state">
                    <div className="chat-empty-copy">
                      <p>Start the conversation</p>
                      <span>Ask Runa anything, or plan your day together.</span>
                    </div>
                    <div className="legacy-empty-content text-center max-w-md">
                      <p className="text-[11px] uppercase tracking-[.16em] text-muted mb-2">A moment with Runa</p>
                      <h3 className="text-[20px] font-medium tracking-[-.03em] text-ink mb-2">
                        What’s on your mind?
                      </h3>
                      <p className="text-muted text-[13px] mb-6">
                        We can make a plan, check your schedule, or untangle a thought.
                      </p>
                      <div>
                        <div className="flex flex-wrap gap-2 mt-2 justify-center">
                          {[].map((suggestion) => (
                            <button
                              key={suggestion}
                              className="chat-suggestion"
                              onClick={() => {
                                setInput(suggestion);
                                const inputElement = document.querySelector(
                                  '.chat-composer textarea',
                                ) as HTMLTextAreaElement;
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
                      <div className="max-w-[78%] px-3 py-2 text-[13px] text-muted bg-surface-hover border border-line rounded-md">
                      <span className="flex items-center gap-2">
                        <span className="animate-pulse">●</span>
                        Thinking...
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="chat-composer-wrap">
                <div className="chat-composer">
                <div className="chat-composer-field">
                  <textarea
                    ref={composerRef}
                    rows={1}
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
                    className="chat-message-input"
                    aria-label="Message Runa"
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
                      chat-send-button
                      ${
                        !input.trim() ||
                        isLoading ||
                        isCreatingNewChat ||
                        isRateLimited
                        ? "is-disabled"
                        : "is-ready"
                      }
                    `}
                    aria-label="Send"
                  >
                    <Send size={18} />
                  </button>
                </div>
                <p className="chat-composer-hint">Enter to send <span>·</span> Shift + Enter for a new line</p>
                </div>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center">
                <p className="text-muted">Select a conversation or</p>
                <button
                  className="text-accent hover:underline mt-2"
                  onClick={() => createNewChat()}
                  disabled={isCreatingNewChat}
                >
                  start a new chat
                </button>
              </div>
            </div>
          )}
        </div>

        {SHOW_COMPANION && !focusMode && <div className="chat-character-column"><p className="character-presence">YOUR COMPANION</p><Companion expression={currentExpression} /></div>}
      </div>
    </div>
  );
}
