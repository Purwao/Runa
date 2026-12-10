import { ipcMain } from "electron";

export function registerExportHandlers(db) {
  ipcMain.handle("data:export-local", () => ({
    events: db.prepare("SELECT * FROM events").all(),
    journals: db.prepare("SELECT * FROM journals").all(),
    notes: db.prepare("SELECT * FROM notes").all(),
    checklists: db.prepare("SELECT * FROM checklists").all(),
    checklist_items: db.prepare("SELECT * FROM checklist_items").all(),
    tasks: db.prepare("SELECT * FROM tasks").all(),
    chats: db.prepare("SELECT * FROM chats").all(),
    messages: db.prepare("SELECT * FROM messages").all(),
  }));
}
