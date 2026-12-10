import { ipcMain } from 'electron'
import databaseService from '../database/index.js'

const db = databaseService.getDb()
const getAllStmt = db.prepare('SELECT * FROM tasks ORDER BY completed ASC, CASE WHEN due_date IS NULL THEN 1 ELSE 0 END, due_date ASC, created_at DESC')
const getByIdStmt = db.prepare('SELECT * FROM tasks WHERE id = ?')
const createStmt = db.prepare('INSERT INTO tasks (title, due_date, priority) VALUES (?, ?, ?)')
const updateStmt = db.prepare('UPDATE tasks SET title = ?, due_date = ?, priority = ?, completed = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
const deleteStmt = db.prepare('DELETE FROM tasks WHERE id = ?')

export function registerTaskHandlers() {
  ipcMain.handle('tasks:getAll', () => getAllStmt.all())
  ipcMain.handle('tasks:create', (_, data) => {
    const title = String(data?.title ?? '').trim()
    if (!title) throw new Error('A task title is required')
    const priority = ['low', 'medium', 'high'].includes(data?.priority) ? data.priority : 'medium'
    const result = createStmt.run(title, data?.due_date || null, priority)
    return getByIdStmt.get(result.lastInsertRowid)
  })
  ipcMain.handle('tasks:update', (_, { id, ...data }) => {
    const existing = getByIdStmt.get(id)
    if (!existing) throw new Error(`Task ${id} was not found`)
    const title = String(data.title ?? existing.title).trim()
    if (!title) throw new Error('A task title is required')
    updateStmt.run(title, data.due_date === undefined ? existing.due_date : (data.due_date || null), data.priority ?? existing.priority, data.completed === undefined ? existing.completed : Number(Boolean(data.completed)), id)
    return getByIdStmt.get(id)
  })
  ipcMain.handle('tasks:delete', (_, id) => {
    const result = deleteStmt.run(id)
    if (!result.changes) throw new Error(`Task ${id} was not found`)
    return { success: true, deletedId: id }
  })
}
