import { ipcMain } from "electron";
import databaseService from "../database/index.js";

export function registerJournalHandlers() {
  const db = databaseService.getDb();

  /*
   * =========================================================
   * JOURNALS
   * =========================================================
   */

  ipcMain.handle(
    "journal:get-journals",
    () => {
      const journals = db
        .prepare(`
          SELECT
            j.*,
            COUNT(n.id) AS note_count
          FROM journals j
          LEFT JOIN notes n
            ON n.journal_id = j.id
          GROUP BY j.id
          ORDER BY j.updated_at DESC
        `)
        .all();

      return journals;
    }
  );

  ipcMain.handle(
    "journal:create-journal",
    (event, journal) => {
      const stmt = db.prepare(`
        INSERT INTO journals (
          title,
          description
        )
        VALUES (?, ?)
      `);

      const result = stmt.run(
        journal.title,
        journal.description || ""
      );

      return db
        .prepare(`
          SELECT
            j.*,
            0 AS note_count
          FROM journals j
          WHERE j.id = ?
        `)
        .get(result.lastInsertRowid);
    }
  );

  ipcMain.handle(
    "journal:update-journal",
    (event, id, journal) => {
      db.prepare(`
        UPDATE journals
        SET
          title = ?,
          description = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        journal.title,
        journal.description || "",
        id
      );

      return db
        .prepare(`
          SELECT
            j.*,
            COUNT(n.id) AS note_count
          FROM journals j
          LEFT JOIN notes n
            ON n.journal_id = j.id
          WHERE j.id = ?
          GROUP BY j.id
        `)
        .get(id);
    }
  );

  ipcMain.handle(
    "journal:delete-journal",
    (event, id) => {
      db.prepare(`
        DELETE FROM journals
        WHERE id = ?
      `).run(id);

      return {
        success: true,
      };
    }
  );

  /*
   * =========================================================
   * NOTES
   * =========================================================
   */

  ipcMain.handle(
    "journal:get-notes",
    (event, journalId) => {
      const notes = db
        .prepare(`
          SELECT *
          FROM notes
          WHERE journal_id = ?
          ORDER BY updated_at DESC
        `)
        .all(journalId);

      return notes.map((note) =>
        buildNote(db, note)
      );
    }
  );

  ipcMain.handle(
    "journal:get-note",
    (event, noteId) => {
      const note = db
        .prepare(`
          SELECT *
          FROM notes
          WHERE id = ?
        `)
        .get(noteId);

      if (!note) {
        return null;
      }

      return buildNote(db, note);
    }
  );

  ipcMain.handle(
    "journal:create-note",
    (event, note) => {
      const result = db
        .prepare(`
          INSERT INTO notes (
            journal_id,
            title,
            content
          )
          VALUES (?, ?, ?)
        `)
        .run(
          note.journalId,
          note.title,
          note.content || ""
        );

      updateJournalTimestamp(
        db,
        note.journalId
      );

      const createdNote = db
        .prepare(`
          SELECT *
          FROM notes
          WHERE id = ?
        `)
        .get(result.lastInsertRowid);

      return buildNote(
        db,
        createdNote
      );
    }
  );

  ipcMain.handle(
    "journal:update-note",
    (event, id, note) => {
      db.prepare(`
        UPDATE notes
        SET
          title = ?,
          content = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        note.title,
        note.content || "",
        id
      );

      const updatedNote = db
        .prepare(`
          SELECT *
          FROM notes
          WHERE id = ?
        `)
        .get(id);

      if (updatedNote) {
        updateJournalTimestamp(
          db,
          updatedNote.journal_id
        );
      }

      return buildNote(
        db,
        updatedNote
      );
    }
  );

  ipcMain.handle(
    "journal:delete-note",
    (event, id) => {
      const note = db
        .prepare(`
          SELECT journal_id
          FROM notes
          WHERE id = ?
        `)
        .get(id);

      db.prepare(`
        DELETE FROM notes
        WHERE id = ?
      `).run(id);

      if (note) {
        updateJournalTimestamp(
          db,
          note.journal_id
        );
      }

      return {
        success: true,
      };
    }
  );

  /*
   * =========================================================
   * CHECKLIST
   * =========================================================
   */

  ipcMain.handle(
    "journal:create-checklist",
    (event, noteId) => {
      const existing = db
        .prepare(`
          SELECT *
          FROM checklists
          WHERE note_id = ?
        `)
        .get(noteId);

      if (existing) {
        return buildChecklist(
          db,
          existing
        );
      }

      const result = db
        .prepare(`
          INSERT INTO checklists (
            note_id,
            title
          )
          VALUES (?, ?)
        `)
        .run(
          noteId,
          "Checklist"
        );

      const checklist = db
        .prepare(`
          SELECT *
          FROM checklists
          WHERE id = ?
        `)
        .get(result.lastInsertRowid);

      updateNoteTimestamp(
        db,
        noteId
      );

      return buildChecklist(
        db,
        checklist
      );
    }
  );

  ipcMain.handle(
    "journal:update-checklist",
    (event, id, title) => {
      db.prepare(`
        UPDATE checklists
        SET
          title = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        title,
        id
      );

      const checklist = db
        .prepare(`
          SELECT *
          FROM checklists
          WHERE id = ?
        `)
        .get(id);

      if (checklist) {
        updateNoteTimestamp(
          db,
          checklist.note_id
        );
      }

      return buildChecklist(
        db,
        checklist
      );
    }
  );

  ipcMain.handle(
    "journal:delete-checklist",
    (event, checklistId) => {
      const checklist = db
        .prepare(`
          SELECT note_id
          FROM checklists
          WHERE id = ?
        `)
        .get(checklistId);

      db.prepare(`
        DELETE FROM checklists
        WHERE id = ?
      `).run(checklistId);

      if (checklist) {
        updateNoteTimestamp(
          db,
          checklist.note_id
        );
      }

      return {
        success: true,
      };
    }
  );

  /*
   * =========================================================
   * CHECKLIST ITEMS
   * =========================================================
   */

  ipcMain.handle(
    "journal:add-checklist-item",
    (event, checklistId) => {
      const position = db
        .prepare(`
          SELECT
            COALESCE(
              MAX(position),
              -1
            ) + 1 AS position
          FROM checklist_items
          WHERE checklist_id = ?
        `)
        .get(checklistId);

      const result = db
        .prepare(`
          INSERT INTO checklist_items (
            checklist_id,
            text,
            completed,
            position
          )
          VALUES (?, ?, ?, ?)
        `)
        .run(
          checklistId,
          "New item",
          0,
          position.position
        );

      const item = db
        .prepare(`
          SELECT *
          FROM checklist_items
          WHERE id = ?
        `)
        .get(result.lastInsertRowid);

      const checklist = db
        .prepare(`
          SELECT note_id
          FROM checklists
          WHERE id = ?
        `)
        .get(checklistId);

      if (checklist) {
        updateNoteTimestamp(
          db,
          checklist.note_id
        );
      }

      return item;
    }
  );

  ipcMain.handle(
    "journal:update-checklist-item",
    (event, id, item) => {
      db.prepare(`
        UPDATE checklist_items
        SET
          text = ?,
          completed = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `).run(
        item.text,
        item.completed ? 1 : 0,
        id
      );

      const checklist = db
        .prepare(`
          SELECT
            c.note_id
          FROM checklist_items ci
          JOIN checklists c
            ON c.id = ci.checklist_id
          WHERE ci.id = ?
        `)
        .get(id);

      if (checklist) {
        updateNoteTimestamp(
          db,
          checklist.note_id
        );
      }

      return db
        .prepare(`
          SELECT *
          FROM checklist_items
          WHERE id = ?
        `)
        .get(id);
    }
  );

  ipcMain.handle(
    "journal:delete-checklist-item",
    (event, id) => {
      const checklist = db
        .prepare(`
          SELECT
            c.note_id
          FROM checklist_items ci
          JOIN checklists c
            ON c.id = ci.checklist_id
          WHERE ci.id = ?
        `)
        .get(id);

      db.prepare(`
        DELETE FROM checklist_items
        WHERE id = ?
      `).run(id);

      if (checklist) {
        updateNoteTimestamp(
          db,
          checklist.note_id
        );
      }

      return {
        success: true,
      };
    }
  );
}

/*
 * =========================================================
 * HELPERS
 * =========================================================
 */

function buildNote(db, note) {
  if (!note) {
    return null;
  }

  const checklist = db
    .prepare(`
      SELECT *
      FROM checklists
      WHERE note_id = ?
    `)
    .get(note.id);

  return {
    ...note,

    checklist: checklist
      ? buildChecklist(
          db,
          checklist
        )
      : null,
  };
}

function buildChecklist(
  db,
  checklist
) {
  if (!checklist) {
    return null;
  }

  const items = db
    .prepare(`
      SELECT *
      FROM checklist_items
      WHERE checklist_id = ?
      ORDER BY position ASC, id ASC
    `)
    .all(checklist.id);

  return {
    ...checklist,

    items: items.map((item) => ({
      ...item,
      completed:
        Boolean(item.completed),
    })),
  };
}

function updateNoteTimestamp(
  db,
  noteId
) {
  db.prepare(`
    UPDATE notes
    SET updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(noteId);
}

function updateJournalTimestamp(
  db,
  journalId
) {
  db.prepare(`
    UPDATE journals
    SET updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(journalId);
}