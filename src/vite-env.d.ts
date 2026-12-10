/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

interface Window {
  RunaAPI: {
    calendar: {
      getEvents: () => Promise<import('./types/calendar').CalendarEvent[]>;
      addEvent: (event: import('./types/calendar').NewCalendarEvent) => Promise<import('./types/calendar').CalendarEvent>;
      updateEvent: (id: number, event: import('./types/calendar').NewCalendarEvent) => Promise<import('./types/calendar').CalendarEvent>;
      deleteEvent: (id: number) => Promise<unknown>;
    };
    journal: {
      getJournals: () => Promise<import('./types/journal').Journal[]>;
      createJournal: (journal: import('./types/journal').NewJournal) => Promise<import('./types/journal').Journal>;
      updateJournal: (id: number, journal: Partial<import('./types/journal').UpdateJournal>) => Promise<import('./types/journal').Journal | null>;
      deleteJournal: (id: number) => Promise<unknown>;
      getNotes: (journalId: number) => Promise<import('./types/journal').Note[]>;
      getNote: (noteId: number) => Promise<import('./types/journal').Note | null>;
      createNote: (note: import('./types/journal').NewNote) => Promise<import('./types/journal').Note>;
      updateNote: (id: number, note: Partial<import('./types/journal').UpdateNote>) => Promise<import('./types/journal').Note | null>;
      deleteNote: (id: number) => Promise<unknown>;
      createChecklist: (noteId: number) => Promise<import('./types/journal').Checklist>;
      updateChecklist: (id: number, title: string) => Promise<import('./types/journal').Checklist | null>;
      deleteChecklist: (id: number) => Promise<unknown>;
      addChecklistItem: (checklistId: number) => Promise<import('./types/journal').ChecklistItem>;
      updateChecklistItem: (id: number, item: Partial<import('./types/journal').ChecklistItem>) => Promise<import('./types/journal').ChecklistItem | null>;
      deleteChecklistItem: (id: number) => Promise<unknown>;
    };
    chats: {
      getAll: () => Promise<import('./types/chat').Chat[]>;
      getById: (id: number) => Promise<import('./types/chat').Chat | null>;
      create: (chat: import('./types/chat').NewChat) => Promise<import('./types/chat').Chat>;
      update: (id: number, title: string) => Promise<import('./types/chat').Chat>;
      delete: (id: number) => Promise<unknown>;
    };
    messages: {
      getByChatId: (chatId: number) => Promise<import('./types/chat').Message[]>;
      getById: (id: number) => Promise<import('./types/chat').Message | null>;
      create: (message: import('./types/chat').NewMessage) => Promise<import('./types/chat').Message>;
      updateExpression: (id: number, expression: import('./types/chat').RunaExpression | null) => Promise<import('./types/chat').Message | null>;
      deleteByChatId: (chatId: number) => Promise<unknown>;
    };
    tasks: {
      getAll: () => Promise<import('./types/task').Task[]>;
      create: (task: { title: string; due_date: string | null; priority: import('./types/task').TaskPriority }) => Promise<import('./types/task').Task>;
      update: (id: number, task: Partial<import('./types/task').Task>) => Promise<import('./types/task').Task>;
      delete: (id: number) => Promise<unknown>;
    };
    taskOrganization?: {
      get: () => Promise<{ categories: string[]; assignments: Record<number, string> } | null>;
      save: (categories: string[], assignments: Record<number, string>) => Promise<void>;
    };
    ai: { complete: (messages: any[], options: Record<string, unknown>) => Promise<any> };
    auth?: { signOut: () => void };
    localData?: {
      exportAll?: () => Promise<Record<string, any[]>>;
      importDesktop?: (backup: Record<string, any[]>, organization: { categories: string[]; assignments: Record<number, string> }) => Promise<{ imported: boolean; message: string }>;
    };
  };
}
