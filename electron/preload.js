import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld(
  "RunaAPI",
  {
    tes: () => {
      console.log("can");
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

    journal: {
      getJournals: () =>
        ipcRenderer.invoke(
          "journal:get-journals"
        ),

      createJournal: (journal) =>
        ipcRenderer.invoke(
          "journal:create-journal",
          journal
        ),

      updateJournal: (
        id,
        journal
      ) =>
        ipcRenderer.invoke(
          "journal:update-journal",
          id,
          journal
        ),

      deleteJournal: (id) =>
        ipcRenderer.invoke(
          "journal:delete-journal",
          id
        ),

      getNotes: (journalId) =>
        ipcRenderer.invoke(
          "journal:get-notes",
          journalId
        ),

      getNote: (noteId) =>
        ipcRenderer.invoke(
          "journal:get-note",
          noteId
        ),

      createNote: (note) =>
        ipcRenderer.invoke(
          "journal:create-note",
          note
        ),

      updateNote: (
        id,
        note
      ) =>
        ipcRenderer.invoke(
          "journal:update-note",
          id,
          note
        ),

      deleteNote: (id) =>
        ipcRenderer.invoke(
          "journal:delete-note",
          id
        ),

      createChecklist: (noteId) =>
        ipcRenderer.invoke(
          "journal:create-checklist",
          noteId
        ),

      updateChecklist: (
        id,
        title
      ) =>
        ipcRenderer.invoke(
          "journal:update-checklist",
          id,
          title
        ),

      deleteChecklist: (id) =>
        ipcRenderer.invoke(
          "journal:delete-checklist",
          id
        ),

      addChecklistItem: (
        checklistId
      ) =>
        ipcRenderer.invoke(
          "journal:add-checklist-item",
          checklistId
        ),

      updateChecklistItem: (
        id,
        item
      ) =>
        ipcRenderer.invoke(
          "journal:update-checklist-item",
          id,
          item
        ),

      deleteChecklistItem: (
        id
      ) =>
        ipcRenderer.invoke(
          "journal:delete-checklist-item",
          id
        ),
    },
    chats: {
      getAll: () =>
        ipcRenderer.invoke(
          "chats:getAll"
        ),

      getById: (id) =>
        ipcRenderer.invoke(
          "chats:getById",
          id
        ),

      create: (chatData) =>
        ipcRenderer.invoke(
          "chats:create",
          chatData
        ),

      update: (id, title) =>
        ipcRenderer.invoke(
          "chats:update",
          { id, title }
        ),

      delete: (id) =>
        ipcRenderer.invoke(
          "chats:delete",
          id
        ),
    },

    messages: {
      getByChatId: (chatId) =>
        ipcRenderer.invoke(
          "messages:getByChatId",
          chatId
        ),

      getById: (id) =>
        ipcRenderer.invoke(
          "messages:getById",
          id
        ),

      create: (messageData) =>
        ipcRenderer.invoke(
          "messages:create",
          messageData
        ),

      updateExpression: (id, expression) =>
        ipcRenderer.invoke(
          "messages:updateExpression",
          { id, expression }
        ),

      deleteByChatId: (chatId) =>
        ipcRenderer.invoke(
          "messages:deleteByChatId",
          chatId
        ),
    },
    tasks: {
      getAll: () => ipcRenderer.invoke("tasks:getAll"),
      create: (taskData) => ipcRenderer.invoke("tasks:create", taskData),
      update: (id, taskData) => ipcRenderer.invoke("tasks:update", { id, ...taskData }),
      delete: (id) => ipcRenderer.invoke("tasks:delete", id),
    },
    ai: {
      complete: (messages, options) => ipcRenderer.invoke("ai:complete", messages, options),
    },
    localData: {
      exportAll: () => ipcRenderer.invoke("data:export-local"),
    },
  }
);
