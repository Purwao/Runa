// hooks/useRunaAPI.ts
// First, define the complete API interface
interface RunaAPI {
  tes: () => void;
  calendar: {
    getEvents: () => Promise<unknown[]>;
    addEvent: (event: unknown) => Promise<unknown>;
    updateEvent: (id: number, event: unknown) => Promise<unknown>;
    deleteEvent: (id: number) => Promise<unknown>;
  };
   journal: {
      getJournals: () => Promise<unknown[]>;
      createJournal: (journal: unknown) => Promise<unknown>;
      updateJournal: (id: number, journal: unknown) => Promise<unknown>;
      deleteJournal: (id: number) => Promise<{ success: boolean }>;
      getNotes: (journalId: number) => Promise<unknown[]>;
      getNote: (noteId: number) => Promise<unknown | null>;
      createNote: (note: unknown) => Promise<unknown>;
      updateNote: (id: number, note: unknown) => Promise<unknown | null>;
      deleteNote: (id: number) => Promise<{ success: boolean }>;
      createChecklist: (noteId: number) => Promise<unknown>;
      updateChecklist: (id: number, title: string) => Promise<unknown | null>;
      deleteChecklist: (checklistId: number) => Promise<{ success: boolean }>;
      addChecklistItem: (checklistId: number) => Promise<unknown>;
      updateChecklistItem: (id: number, item: unknown) => Promise<unknown | null>;
      deleteChecklistItem: (id: number) => Promise<{ success: boolean }>;
    };
}

export function useRunaAPI() {
  // Check if API exists
  if (typeof window === 'undefined') {
    return null;
  }

  const api = (window as any).RunaAPI as RunaAPI | undefined;
  
  if (!api) {
    console.warn('RunaAPI not available');
    return null;
  }

  return api;
}