import { BrowserWindow, app} from "electron";
import path from "path";
import { fileURLToPath } from "url";
import { registerCalendarHandlers } from "./ipc/calendar.js";
import { registerJournalHandlers } from "./ipc/journal.js";
import { registerChatHandlers } from "./ipc/chat.js";
import { registerTaskHandlers } from "./ipc/tasks.js";
import { registerAIHandlers } from "./ipc/ai.js";
import { registerExportHandlers } from "./ipc/export.js";
import databaseService from "./database/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,

    minWidth: 900,
    minHeight: 650,

    webPreferences: {
      preload: path.join(__dirname, "preload.js"),

      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (app.isPackaged) win.loadFile(path.join(__dirname, "../dist/index.html"));
  else {
    win.loadURL("http://localhost:5173");
    win.webContents.openDevTools();
  }
}

app.whenReady().then(() => {
    try {
      process.loadEnvFile(path.join(app.getAppPath(), ".env"));
    } catch {
      // In packaged builds, set GROQ_API_KEY in the process environment instead.
    }
    databaseService.initialize();
    databaseService.migrate();
    registerCalendarHandlers();
    registerJournalHandlers();
    registerChatHandlers();
    registerTaskHandlers();
    registerAIHandlers();
    registerExportHandlers(databaseService.getDb());
    createWindow();
}
);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin")
    app.quit();
});
