import { contextBridge,ipcRenderer } from "electron";

contextBridge.exposeInMainWorld(
  "RunaAPI",
  {
    tes: ()=> {
        console.log("can")
    },
    calendar: {

      getEvents: () =>
        ipcRenderer.invoke(
          "calendar:get-events"
        ),

      addEvent: (event) =>
        ipcRenderer.invoke(
          "calendar:add-event",
          event
        ),

      updateEvent: (
        id,
        event
      ) =>
        ipcRenderer.invoke(
          "calendar:update-event",
          id,
          event
        ),

      deleteEvent: (id) =>
        ipcRenderer.invoke(
          "calendar:delete-event",
          id
        ),

    },

  }
);