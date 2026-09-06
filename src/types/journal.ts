export interface Journal {
  id: number;
  title: string;
  description: string;
  created_at: string;
  updated_at: string;
  note_count: number;
}

export interface NewJournal {
  title: string;
  description?: string;
}

export interface UpdateJournal {
  title: string;
  description?: string;
}

export interface Note {
  id: number;
  journal_id: number;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
  checklist: Checklist | null;
}

export interface NewNote {
  journalId: number;
  title: string;
  content?: string;
}

export interface UpdateNote {
  title: string;
  content?: string;
}

export interface Checklist {
  id: number;
  note_id: number;
  title: string;
  created_at: string;
  updated_at: string;
  items: ChecklistItem[];
}

export interface ChecklistItem {
  id: number;
  checklist_id: number;
  text: string;
  completed: boolean;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface UpdateChecklistItem {
  text: string;
  completed: boolean;
}

export interface ChecklistProgress {
  completed: number;
  total: number;
  percentage: number;
}