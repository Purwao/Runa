export function registerCalendarHandlers(ipcMain, db) {
  const getEventsStmt = db.prepare(`
    SELECT * FROM events
    ORDER BY start_date ASC
  `);
  const getEventByIdStmt = db.prepare('SELECT * FROM events WHERE id = ?');
  const addEventStmt = db.prepare(`
    INSERT INTO events (
      title, description, start_date, end_date, color, start_time, end_time
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  const updateEventStmt = db.prepare(`
    UPDATE events
    SET title = ?, description = ?, start_date = ?, end_date = ?, color = ?,
        start_time = ?, end_time = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `);
  const deleteEventStmt = db.prepare('DELETE FROM events WHERE id = ?');

  ipcMain.handle('calendar:get-events', () => getEventsStmt.all());

  ipcMain.handle('calendar:add-event', (_, eventData) => {
    const { title, description, start_date, end_date, color, start_time, end_time } = eventData;
    const info = addEventStmt.run(
      title,
      description || null,
      start_date,
      end_date,
      color || '#718A76',
      start_time || null,
      end_time || null,
    );
    return getEventByIdStmt.get(info.lastInsertRowid);
  });

  ipcMain.handle('calendar:update-event', (_, id, updatedData) => {
    const { title, description, start_date, end_date, color, start_time, end_time } = updatedData;
    const result = updateEventStmt.run(
      title,
      description || null,
      start_date,
      end_date,
      color || '#718A76',
      start_time || null,
      end_time || null,
      id,
    );
    if (result.changes === 0) throw new Error(`Event with id ${id} not found`);
    return getEventByIdStmt.get(id);
  });

  ipcMain.handle('calendar:delete-event', (_, id) => {
    const result = deleteEventStmt.run(id);
    if (result.changes === 0) throw new Error(`Event with id ${id} not found`);
    return { success: true, deletedId: id };
  });
}
