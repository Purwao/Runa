// services/calendarService.ts
import type { CalendarEvent, NewCalendarEvent } from "../types/calendar";

export class CalendarService {
  static async getEvents(): Promise<CalendarEvent[]> {
    return window.RunaAPI.calendar.getEvents();
  }

  static async getEventsForDateRange(startDate: string, endDate: string): Promise<CalendarEvent[]> {
    const allEvents = await this.getEvents();
    return allEvents.filter(event => 
      event.start_date >= startDate && event.end_date <= endDate
    );
  }

  static async getTodayEvents(): Promise<CalendarEvent[]> {
    const today = new Date().toISOString().split('T')[0];
    const allEvents = await this.getEvents();
    return allEvents.filter(event => 
      event.start_date <= today && event.end_date >= today
    );
  }

  static async getTomorrowEvents(): Promise<CalendarEvent[]> {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateStr = tomorrow.toISOString().split('T')[0];
    const allEvents = await this.getEvents();
    return allEvents.filter(event => 
      event.start_date <= dateStr && event.end_date >= dateStr
    );
  }

  static async getUpcomingEvents(days = 7): Promise<CalendarEvent[]> {
    const today = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);
    
    const startStr = today.toISOString().split('T')[0];
    const endStr = endDate.toISOString().split('T')[0];
    
    const allEvents = await this.getEvents();
    return allEvents.filter(event => 
      event.end_date >= startStr && event.start_date <= endStr
    ).sort((a, b) => a.start_date.localeCompare(b.start_date));
  }

  static async createEvent(eventData: NewCalendarEvent): Promise<CalendarEvent> {
    return window.RunaAPI.calendar.addEvent(eventData);
  }

  static async deleteEvent(id: number): Promise<void> {
    await window.RunaAPI.calendar.deleteEvent(id);
  }
}
