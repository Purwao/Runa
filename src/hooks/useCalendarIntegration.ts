// hooks/useCalendarIntegration.ts
import { useState, useCallback } from 'react';
import type { CalendarEvent, NewCalendarEvent } from '../types/calendar';
import { normalizeStoredCalendarDate } from '../utils/calendarDates';

export function useCalendarIntegration() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(false);

  const loadEvents = useCallback(async () => {
    try {
      setLoading(true);
      const data = (await window.RunaAPI.calendar.getEvents()).map(event => ({
        ...event,
        start_date: normalizeStoredCalendarDate(event.start_date),
        end_date: normalizeStoredCalendarDate(event.end_date),
      }));
      setEvents(data);
      return data;
    } catch (error) {
      console.error('Failed to load events:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  }, []);

  const getTodayEvents = useCallback(async () => {
    const today = new Date().toISOString().split('T')[0];
    const allEvents = await loadEvents();
    return allEvents.filter(e => e.start_date <= today && e.end_date >= today);
  }, [loadEvents]);

  const getUpcomingEvents = useCallback(async (days: number = 7) => {
    const today = new Date().toISOString().split('T')[0];
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);
    const endStr = endDate.toISOString().split('T')[0];
    
    const allEvents = await loadEvents();
    return allEvents.filter(e => 
      e.end_date >= today && e.start_date <= endStr
    ).sort((a, b) => a.start_date.localeCompare(b.start_date));
  }, [loadEvents]);

  const addEvent = useCallback(async (eventData: NewCalendarEvent) => {
    const newEvent = await window.RunaAPI.calendar.addEvent(eventData);
    setEvents(prev => [...prev, newEvent]);
    return newEvent;
  }, []);

  const deleteEvent = useCallback(async (id: number) => {
    await window.RunaAPI.calendar.deleteEvent(id);
    setEvents(prev => prev.filter(e => e.id !== id));
  }, []);

  return {
    events,
    loading,
    loadEvents,
    getTodayEvents,
    getUpcomingEvents,
    addEvent,
    deleteEvent
  };
}
