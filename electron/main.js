import { BrowserWindow, app} from "electron";
import path from "path";
import { fileURLToPath } from "url";
import { registerCalendarHandlers } from "./ipc/calendar.js";
import { registerJournalHandlers } from "./ipc/journal.js";
import { registerChatHandlers } from "./ipc/chat.js";
import databaseService from "./database/index.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,

    minWidth: 1200,
    minHeight: 900,

    webPreferences: {
      preload: path.join(__dirname, "preload.js"),

      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.loadURL("http://localhost:5173");

  win.webContents.openDevTools();
}

app.whenReady().then(() => {
    databaseService.initialize();
    databaseService.migrate();
    registerCalendarHandlers();
    registerJournalHandlers();
    registerChatHandlers();
    createWindow();
}
);

app.on("window-all-closed", () => {
  if (process.platform !== "darwin")
    app.quit();
});
