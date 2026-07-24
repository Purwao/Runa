export interface CalendarEvent {
  id: number;
  title: string;
  description?: string;
  start_date: string;  // ISO format: "2026-07-24"
  end_date: string;    // ISO format: "2026-07-24"
  color?: string;
  source?: 'runa' | 'external';
  created_at?: string;
  updated_at?: string;
}

// For adding new events (id is optional)
export type NewCalendarEvent = Omit<CalendarEvent, 'id' | 'created_at' | 'updated_at'>;