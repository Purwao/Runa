import Database from "better-sqlite3";
import path from "path";
import { app } from "electron";
import fs from "fs";

class DatabaseService {
  constructor() {
    this.dbPath = path.join(app.getPath("userData"), "runa.db");
    this.db = null;
  }

  initialize() {
    // Ensure the directory exists
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    // Connect to database
    this.db = new Database(this.dbPath);

    // Enable foreign keys
    this.db.pragma("foreign_keys = ON");

    // Create tables
    this.createTables();
    this.migrate();

    console.log(`✅ Database initialized at: ${this.dbPath}`);
    return this.db;
  }

  createTables() {
    // Calendar Events Table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        start_time TEXT,
        end_time TEXT,
        color TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Settings Table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Users Table (example)
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS journals (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        description TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP
      )

    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS notes (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        journal_id INTEGER NOT NULL,
        title TEXT NOT NULL,
        content TEXT DEFAULT '',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (journal_id)
          REFERENCES journals(id)
          ON DELETE CASCADE
      )
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS checklists (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        note_id INTEGER NOT NULL UNIQUE,
        title TEXT NOT NULL DEFAULT 'Checklist',
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (note_id)
          REFERENCES notes(id)
          ON DELETE CASCADE
      )
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS checklist_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        checklist_id INTEGER NOT NULL,
        text TEXT NOT NULL DEFAULT '',
        completed INTEGER NOT NULL DEFAULT 0,
        position INTEGER NOT NULL DEFAULT 0,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT DEFAULT CURRENT_TIMESTAMP,

        FOREIGN KEY (checklist_id)
          REFERENCES checklists(id)
          ON DELETE CASCADE
      )
    `);

    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_notes_journal_id
      ON notes(journal_id)
    `);

    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_checklist_items_checklist_id
      ON checklist_items(checklist_id)
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS chats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        due_date TEXT,
        priority TEXT NOT NULL DEFAULT 'medium',
        completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
      CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chat_id INTEGER NOT NULL,
        role TEXT NOT NULL,
        text TEXT NOT NULL,
        expression TEXT,
        created_at TEXT NOT NULL,

        FOREIGN KEY (chat_id)
        REFERENCES chats(id)
        ON DELETE CASCADE
      );
    `);

    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_messages_chat_id
      ON messages(chat_id);
    `);

    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_chats_created_at
      ON chats(created_at);
    `);

    console.log("✅ Tables created/verified");
  }

  // Utility methods
  getDb() {
    if (!this.db) {
      this.initialize();
    }
    return this.db;
  }

  close() {
    if (this.db) {
      this.db.close();
      console.log("✅ Database closed");
    }
  }

  // Run migrations if needed
  migrate() {
    const columns = new Set(this.db.pragma("table_info(events)").map((column) => column.name));
    if (!columns.has("start_time")) this.db.exec("ALTER TABLE events ADD COLUMN start_time TEXT");
    if (!columns.has("end_time")) this.db.exec("ALTER TABLE events ADD COLUMN end_time TEXT");
    console.log("✅ Migrations complete");
  }
}

// Singleton instance
const databaseService = new DatabaseService();
export default databaseService;
