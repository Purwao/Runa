import { ipcMain } from "electron";
import databaseService from "../database/index.js";
import { CloudCog } from "lucide-react";

console.log("✅ Calendar IPC Loaded with Database");

// Get database instance
const db = databaseService.getDb();

// Prepare statements for better performance
const getEventsStmt = db.prepare(`
  SELECT * FROM events 
  WHERE start_date >= date('now', '-30 days')
  ORDER BY start_date ASC
`);

const getEventByIdStmt = db.prepare(`
  SELECT * FROM events WHERE id = ?
`);

const addEventStmt = db.prepare(`
  INSERT INTO events (
    title, description, start_date, end_date, color
  ) VALUES (?, ?, ?, ?, ?)
`);

const updateEventStmt = db.prepare(`
  UPDATE events 
  SET 
    title = ?,
    description = ?,
    start_date = ?,
    end_date = ?,
    color = ?,
    updated_at = CURRENT_TIMESTAMP
  WHERE id = ?
`);

const deleteEventStmt = db.prepare(`
  DELETE FROM events WHERE id = ?
`);

export function registerCalendarHandlers() {
  ipcMain.handle("calendar:get-events", () => {
    try {
      const events = getEventsStmt.all();
      return events.map(event => ({
        ...event,
      }));
    } catch (error) {
      console.error("Error getting events:", error);
      throw error;
    }
  });

  ipcMain.handle("calendar:add-event", (_, eventData) => {
    try {
      const { title, description, start_date, end_date, color } = eventData;
      
      const info = addEventStmt.run(
        title,
        description || null,
        start_date,
        end_date,
        color || '#4CAF50'
      );

      // Get the created event
      const newEvent = getEventByIdStmt.get(info.lastInsertRowid);
      
      console.log(newEvent)

      return {
        ...newEvent,
      };
    } catch (error) {
      console.error("Error adding event:", error);
      throw error;
    }
  });

  ipcMain.handle("calendar:update-event", (_, id, updatedData) => {
    try {
      const { title, description, start_date, end_date, color } = updatedData;
      
      const result = updateEventStmt.run(
        title,
        description || null,
        start_date,
        end_date,
        color || '#4CAF50',
        id
      );

      if (result.changes === 0) {
        throw new Error(`Event with id ${id} not found`);
      }

      // Return updated event
      const updatedEvent = getEventByIdStmt.get(id);
      return {
        ...updatedEvent,

      };
    } catch (error) {
      console.error("Error updating event:", error);
      throw error;
    }
  });

  ipcMain.handle("calendar:delete-event", (_, id) => {
    try {
      const result = deleteEventStmt.run(id);
      
      if (result.changes === 0) {
        throw new Error(`Event with id ${id} not found`);
      }

      return { success: true, deletedId: id };
    } catch (error) {
      console.error("Error deleting event: ", error, "id: ", id);
      throw error;
    }
  });
}