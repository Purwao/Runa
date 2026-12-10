type CloudSession = {
  access_token: string
  refresh_token: string
  expires_at?: number
  user?: { id: string; email?: string }
}

const cloudUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "")
const publicKey = import.meta.env.VITE_SUPABASE_ANON_KEY
const sessionStorageKey = "runa:supabase-session"

export const cloudConfigured = Boolean(cloudUrl && publicKey)

function saveSession(session: CloudSession | null) {
  if (session) localStorage.setItem(sessionStorageKey, JSON.stringify(session))
  else localStorage.removeItem(sessionStorageKey)
}

export function readCloudSession(): CloudSession | null {
  try {
    const value = localStorage.getItem(sessionStorageKey)
    return value ? JSON.parse(value) as CloudSession : null
  } catch {
    return null
  }
}

export async function restoreCloudSessionFromAuthCallback(): Promise<CloudSession | null> {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""))
  const authError = params.get("error_description") || params.get("error")
  if (authError) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`)
    throw new Error(authError)
  }

  const accessToken = params.get("access_token")
  const refreshToken = params.get("refresh_token")
  if (!accessToken && !refreshToken) return null
  if (!accessToken || !refreshToken) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`)
    throw new Error("The confirmation link is incomplete. Request a new confirmation email and try again.")
  }

  const userResponse = await fetch(`${cloudUrl}/auth/v1/user`, {
    headers: { apikey: publicKey!, Authorization: `Bearer ${accessToken}` },
  })
  const user = await userResponse.json().catch(() => ({}))
  if (!userResponse.ok) {
    window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`)
    throw new Error(user.message || "Email confirmation succeeded, but Runa could not start your session. Sign in with your email and password.")
  }

  const expiresIn = Number(params.get("expires_in")) || 3600
  const session: CloudSession = {
    access_token: accessToken,
    refresh_token: refreshToken,
    expires_at: Math.floor(Date.now() / 1000) + expiresIn,
    user,
  }
  saveSession(session)
  window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`)
  return session
}

async function authRequest(path: string, body: object) {
  const response = await fetch(`${cloudUrl}/auth/v1/${path}`, {
    method: "POST",
    headers: { apikey: publicKey!, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.msg || data.message || data.error_description || "Authentication failed")
  return data
}

export async function signIn(email: string, password: string) {
  const session = await authRequest("token?grant_type=password", { email, password }) as CloudSession
  saveSession({ ...session, expires_at: Math.floor(Date.now() / 1000) + 3600 })
  return session
}

export async function signUp(email: string, password: string) {
  const response = await authRequest("signup", { email, password }) as CloudSession
  if (response.access_token) saveSession({ ...response, expires_at: Math.floor(Date.now() / 1000) + 3600 })
  return response
}

export function signOut() {
  saveSession(null)
}

async function refreshSession(session: CloudSession) {
  const next = await authRequest("token?grant_type=refresh_token", { refresh_token: session.refresh_token }) as CloudSession
  const updated = { ...next, expires_at: Math.floor(Date.now() / 1000) + 3600 }
  saveSession(updated)
  return updated
}

export function installCloudAPI(initialSession: CloudSession) {
  let session = initialSession

  const request = async (table: string, query = "", init: RequestInit = {}, retry = true): Promise<any> => {
    if (session.expires_at && session.expires_at < Date.now() / 1000 + 60) {
      session = await refreshSession(session)
    }
    const response = await fetch(`${cloudUrl}/rest/v1/${table}${query ? `?${query}` : ""}`, {
      ...init,
      headers: {
        apikey: publicKey!,
        Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json",
        ...(init.headers || {}),
      },
    })
    if (response.status === 401 && retry) {
      session = await refreshSession(session)
      return request(table, query, init, false)
    }
    if (!response.ok) {
      const data = await response.json().catch(() => ({}))
      throw new Error(data.message || data.error || `Cloud request failed (${response.status})`)
    }
    if (response.status === 204) return null
    return response.json()
  }

  const select = (table: string, params: Record<string, string> = {}) => {
    const query = new URLSearchParams({ select: "*", ...params })
    return request(table, query.toString())
  }
  const insert = async (table: string, row: Record<string, unknown>) => {
    const rows = await request(table, "select=*", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({ ...row, user_id: session.user?.id }),
    })
    return rows[0]
  }
  const update = async (table: string, id: number, patch: Record<string, unknown>) => {
    const rows = await request(table, `id=eq.${id}&select=*`, {
      method: "PATCH",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify(patch),
    })
    return rows[0] ?? null
  }
  const remove = (table: string, id: number) => request(table, `id=eq.${id}`, { method: "DELETE" })
  const one = async (table: string, id: number) => (await select(table, { id: `eq.${id}`, limit: "1" }))[0] ?? null

  const listNotes = async (journalId: number) => {
    const notes = await select("notes", { journal_id: `eq.${journalId}`, order: "updated_at.desc" })
    return attachChecklists(notes)
  }
  const attachChecklists = async (notes: any[]) => {
    if (!notes.length) return notes.map((note) => ({ ...note, checklist: null }))
    const checklists = await select("checklists", { note_id: `in.(${notes.map((note) => note.id).join(",")})` })
    if (!checklists.length) return notes.map((note) => ({ ...note, checklist: null }))
    const items = await select("checklist_items", {
      checklist_id: `in.(${checklists.map((checklist: any) => checklist.id).join(",")})`,
      order: "position.asc",
    })
    return notes.map((note) => {
      const checklist = checklists.find((item: any) => item.note_id === note.id)
      return {
        ...note,
        checklist: checklist ? { ...checklist, items: items.filter((item: any) => item.checklist_id === checklist.id) } : null,
      }
    })
  }

  const api = {
    calendar: {
      getEvents: () => select("events", { order: "start_date.asc" }),
      addEvent: (event: Record<string, unknown>) => insert("events", event),
      updateEvent: (id: number, event: Record<string, unknown>) => update("events", id, event),
      deleteEvent: (id: number) => remove("events", id),
    },
    journal: {
      getJournals: async () => {
        const journals = await select("journals", { order: "updated_at.desc" })
        const notes = journals.length ? await select("notes", { journal_id: `in.(${journals.map((journal: any) => journal.id).join(",")})` }) : []
        return journals.map((journal: any) => ({ ...journal, note_count: notes.filter((note: any) => note.journal_id === journal.id).length }))
      },
      createJournal: (journal: Record<string, unknown>) => insert("journals", journal),
      updateJournal: async (id: number, journal: Record<string, unknown>) => {
        const row = await update("journals", id, { ...journal, updated_at: new Date().toISOString() })
        if (!row) return null
        const notes = await select("notes", { journal_id: `eq.${id}` })
        return { ...row, note_count: notes.length }
      },
      deleteJournal: async (id: number) => { await remove("journals", id); return { success: true } },
      getNotes: listNotes,
      getNote: async (id: number) => {
        const note = await one("notes", id)
        return note ? (await attachChecklists([note]))[0] : null
      },
      createNote: async (note: { journalId: number; title: string; content?: string }) => {
        const created = await insert("notes", { journal_id: note.journalId, title: note.title, content: note.content || "" })
        return { ...created, checklist: null }
      },
      updateNote: async (id: number, changes: Record<string, unknown>) => {
        const row = await update("notes", id, { ...changes, updated_at: new Date().toISOString() })
        return row ? (await attachChecklists([row]))[0] : null
      },
      deleteNote: async (id: number) => { await remove("notes", id); return { success: true } },
      createChecklist: async (noteId: number) => {
        const existing = (await select("checklists", { note_id: `eq.${noteId}`, limit: "1" }))[0]
        const checklist = existing || await insert("checklists", { note_id: noteId, title: "Checklist" })
        return { ...checklist, items: [] }
      },
      updateChecklist: (id: number, title: string) => update("checklists", id, { title, updated_at: new Date().toISOString() }),
      deleteChecklist: async (id: number) => { await remove("checklists", id); return { success: true } },
      addChecklistItem: async (checklistId: number) => {
        const items = await select("checklist_items", { checklist_id: `eq.${checklistId}`, order: "position.desc", limit: "1" })
        return insert("checklist_items", { checklist_id: checklistId, text: "New item", completed: false, position: (items[0]?.position ?? -1) + 1 })
      },
      updateChecklistItem: (id: number, item: Record<string, unknown>) => update("checklist_items", id, { ...item, updated_at: new Date().toISOString() }),
      deleteChecklistItem: async (id: number) => { await remove("checklist_items", id); return { success: true } },
    },
    chats: {
      getAll: () => select("chats", { order: "created_at.desc" }),
      getById: (id: number) => one("chats", id),
      create: (chat: Record<string, unknown>) => insert("chats", chat),
      update: (id: number, title: string) => update("chats", id, { title, updated_at: new Date().toISOString() }),
      delete: async (id: number) => { await remove("chats", id); return { success: true, deletedId: id } },
    },
    messages: {
      getByChatId: (chatId: number) => select("messages", { chat_id: `eq.${chatId}`, order: "created_at.asc" }),
      getById: (id: number) => one("messages", id),
      create: async (message: { chatId: number; role: string; text: string; expression?: string | null }) => insert("messages", {
        chat_id: message.chatId, role: message.role, text: message.text, expression: message.expression || null,
      }),
      updateExpression: (id: number, expression: string | null) => update("messages", id, { expression }),
      deleteByChatId: async (chatId: number) => {
        await request("messages", `chat_id=eq.${chatId}`, { method: "DELETE" })
        return { success: true }
      },
    },
    tasks: {
      getAll: () => select("tasks", { order: "completed.asc,due_date.asc.nullslast,created_at.desc" }),
      create: (task: Record<string, unknown>) => insert("tasks", task),
      update: (id: number, task: Record<string, unknown>) => update("tasks", id, task),
      delete: async (id: number) => { await remove("tasks", id); return { success: true, deletedId: id } },
    },
    taskOrganization: {
      get: async () => (await select("task_organization", { user_id: `eq.${session.user?.id}`, limit: "1" }))[0] ?? null,
      save: async (categories: string[], assignments: Record<number, string>) => {
        await request("task_organization", "on_conflict=user_id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({ user_id: session.user?.id, categories, assignments, updated_at: new Date().toISOString() }),
        })
      },
    },
    localData: {
      importDesktop: async (backup: Record<string, any[]>, organization: { categories: string[]; assignments: Record<number, string> }) => {
        const markers = await select("desktop_imports", { user_id: `eq.${session.user?.id}`, limit: "1" })
        if (markers[0]?.status === "complete") return { imported: false, message: "This desktop library was already imported." }
        if (!markers.length) {
          const existing = await Promise.all(["events", "journals", "tasks", "chats"].map((table) => select(table, { limit: "1" })))
          if (existing.some((rows) => rows.length)) {
            throw new Error("This cloud account already has data. Import is only available into an empty account.")
          }
        }
        await request("desktop_imports", "on_conflict=user_id", {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({ user_id: session.user?.id, status: "pending" }),
        })

        const importRows = async (table: string, rows: any[], convert: (row: any) => Record<string, unknown> = (row) => row) => {
          const idMap = new Map<number, number>()
          for (let start = 0; start < rows.length; start += 100) {
            const batch = rows.slice(start, start + 100).map((row) => {
              const { id, ...rest } = convert(row)
              return { ...rest, legacy_id: id, user_id: session.user?.id }
            })
            if (!batch.length) continue
            const imported = await request(table, "on_conflict=user_id,legacy_id&select=id,legacy_id", {
              method: "POST",
              headers: { Prefer: "resolution=merge-duplicates,return=representation" },
              body: JSON.stringify(batch),
            })
            for (const row of imported) idMap.set(Number(row.legacy_id), Number(row.id))
          }
          return idMap
        }

        await importRows("events", backup.events || [])
        const journalIds = await importRows("journals", backup.journals || [])
        const noteIds = await importRows("notes", backup.notes || [], (row) => ({ ...row, journal_id: journalIds.get(row.journal_id) }))
        const checklistIds = await importRows("checklists", backup.checklists || [], (row) => ({ ...row, note_id: noteIds.get(row.note_id) }))
        await importRows("checklist_items", backup.checklist_items || [], (row) => ({ ...row, checklist_id: checklistIds.get(row.checklist_id), completed: Boolean(row.completed) }))
        const taskIds = await importRows("tasks", backup.tasks || [])
        const chatIds = await importRows("chats", backup.chats || [])
        await importRows("messages", backup.messages || [], (row) => ({ ...row, chat_id: chatIds.get(row.chat_id) }))

        const migratedAssignments = Object.fromEntries(Object.entries(organization.assignments || {}).flatMap(([oldId, category]) => {
          const newId = taskIds.get(Number(oldId))
          return newId === undefined ? [] : [[newId, category]]
        }))
        await api.taskOrganization.save(organization.categories || ["General"], migratedAssignments)
        await request("desktop_imports", `user_id=eq.${session.user?.id}`, {
          method: "PATCH",
          headers: { Prefer: "return=minimal" },
          body: JSON.stringify({ status: "complete", updated_at: new Date().toISOString() }),
        })
        return { imported: true, message: "Desktop data is now available in your Runa account." }
      },
    },
    ai: {
      complete: async (messages: unknown[], options: Record<string, unknown>) => {
        const response = await fetch(`${cloudUrl}/functions/v1/chat-completion`, {
          method: "POST",
          headers: { apikey: publicKey!, Authorization: `Bearer ${session.access_token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ messages, ...options }),
        })
        const data = await response.json().catch(() => ({}))
        if (!response.ok) throw new Error(data.error || "The chat service could not respond")
        return data
      },
    },
    auth: { signOut },
  }

  window.RunaAPI = api as unknown as Window["RunaAPI"]
  return api
}
