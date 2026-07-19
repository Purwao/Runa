import { app, BrowserWindow } from "electron";
import path from "path";
import { fileURLToPath } from "url";


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);


function createWindow() {

    const window = new BrowserWindow({

        width: 1200,
        height: 800,

        minWidth: 900,
        minHeight: 600,

        webPreferences: {

            preload: path.join(
                __dirname,
                "preload.ts"
            ),

            contextIsolation: true,
            nodeIntegration: false

        }

    });


    window.loadURL(
        "http://localhost:5173"
    );

}


app.whenReady()
.then(() => {

    createWindow();

});