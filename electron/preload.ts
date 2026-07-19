import { contextBridge } from "electron";


contextBridge.exposeInMainWorld(
    "runa",
    {

        version: "0.1.0"

    }
);