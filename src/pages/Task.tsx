import { useEffect, useMemo, useState } from 'react'
import { Check, Pencil, Plus, Trash2 } from 'lucide-react'
import type { Task as TaskItem, TaskPriority } from '../types/task'

const api = () => window.RunaAPI?.tasks
const formatDue = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })

export function Task() {
  const [tasks, setTasks] = useState<TaskItem[]>([])
  const [title, setTitle] = useState('')
  const [dueDate, setDueDate] = useState('')
  const [priority, setPriority] = useState<TaskPriority>('medium')
  const [newTaskCategory, setNewTaskCategory] = useState('General')
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')
  const [categories, setCategories] = useState<string[]>(() => {
    if (window.RunaAPI?.taskOrganization) return ['General']
    try { return JSON.parse(localStorage.getItem('runa:task-categories') || '["General"]') } catch { return ['General'] }
  })
  const [taskCategories, setTaskCategories] = useState<Record<number, string>>(() => {
    if (window.RunaAPI?.taskOrganization) return {}
    try { return JSON.parse(localStorage.getItem('runa:task-category-assignments') || '{}') } catch { return {} }
  })
  const [newCategory, setNewCategory] = useState('')
  const [draggedTaskId, setDraggedTaskId] = useState<number | null>(null)
  const [draggedCategory, setDraggedCategory] = useState<string | null>(null)
  const [organizationLoaded, setOrganizationLoaded] = useState(false)
  const [editingCategory, setEditingCategory] = useState<string | null>(null)
  const [categoryTitleDraft, setCategoryTitleDraft] = useState('')
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null)
  const [taskTitleDraft, setTaskTitleDraft] = useState('')

  useEffect(() => {
    const organization = window.RunaAPI?.taskOrganization
    if (!organization) { setOrganizationLoaded(true); return }
    organization.get().then((saved: { categories?: string[]; assignments?: Record<number, string> } | null) => {
      if (saved) {
        if (Array.isArray(saved.categories) && saved.categories.length) setCategories(saved.categories)
        if (saved.assignments) setTaskCategories(saved.assignments)
      }
    }).catch(() => setError('Task categories could not be loaded from your account.')).finally(() => setOrganizationLoaded(true))
  }, [])
  useEffect(() => {
    if (!organizationLoaded) return
    const organization = window.RunaAPI?.taskOrganization
    if (organization) {
      organization.save(categories, taskCategories).catch(() => setError('Task organization could not be saved to your account.'))
    } else {
      localStorage.setItem('runa:task-categories', JSON.stringify(categories))
      localStorage.setItem('runa:task-category-assignments', JSON.stringify(taskCategories))
    }
  }, [categories, taskCategories, organizationLoaded])

  useEffect(() => {
    let active = true
    api()?.getAll().then((loaded) => { if (active) { setTasks(loaded); setError('') } }).catch(() => { if (active) setError('Tasks could not be loaded. Please try again.') })
    return () => { active = false }
  }, [])

  const orderedTasks = useMemo(() => [...tasks].sort((a, b) =>
    (a.due_date ?? '9999-12-31').localeCompare(b.due_date ?? '9999-12-31') || b.created_at.localeCompare(a.created_at)), [tasks])

  const addCategory = (event: React.FormEvent) => {
    event.preventDefault()
    const category = newCategory.trim()
    if (!category || categories.some((existing) => existing.toLocaleLowerCase() === category.toLocaleLowerCase())) return
    setCategories((current) => [...current, category])
    setNewCategory('')
  }

  const removeCategory = (category: string) => {
    if (category === 'General') return
    setCategories((current) => current.filter((item) => item !== category))
    setTaskCategories((current) => Object.fromEntries(Object.entries(current).map(([id, value]) => [id, value === category ? 'General' : value])))
    setNewTaskCategory((current) => current === category ? 'General' : current)
  }

  const renameCategory = (previousName: string) => {
    const nextName = categoryTitleDraft.trim()
    setEditingCategory(null)
    if (!nextName || nextName === previousName) return
    if (categories.some((category) => category !== previousName && category.toLocaleLowerCase() === nextName.toLocaleLowerCase())) return
    setCategories((current) => current.map((category) => category === previousName ? nextName : category))
    setTaskCategories((current) => Object.fromEntries(Object.entries(current).map(([id, category]) => [id, category === previousName ? nextName : category])))
    setNewTaskCategory((current) => current === previousName ? nextName : current)
  }

  const dropTaskInCategory = (category: string) => {
    if (draggedTaskId === null) return
    setTaskCategories((current) => ({ ...current, [draggedTaskId]: category }))
    setDraggedTaskId(null)
  }

  const dropCategoryOn = (targetCategory: string) => {
    if (!draggedCategory || draggedCategory === targetCategory) return
    setCategories((current) => {
      const from = current.indexOf(draggedCategory)
      const to = current.indexOf(targetCategory)
      if (from < 0 || to < 0) return current
      const reordered = [...current]
      reordered.splice(from, 1)
      reordered.splice(to, 0, draggedCategory)
      return reordered
    })
    setDraggedCategory(null)
  }

  const saveTaskTitle = async (task: TaskItem) => {
    const nextTitle = taskTitleDraft.trim()
    setEditingTaskId(null)
    if (!nextTitle || nextTitle === task.title) return
    try {
      const updated = await api()?.update(task.id, { title: nextTitle })
      if (updated) setTasks((current) => current.map((item) => item.id === task.id ? updated : item))
    } catch { setError('The task title could not be updated.') }
  }

  const addTask = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!title.trim()) return
    try {
      const task = await api()?.create({ title: title.trim(), due_date: dueDate || null, priority })
      if (task) {
        setTasks((current) => [...current, task])
        setTaskCategories((current) => ({ ...current, [task.id]: newTaskCategory }))
      }
      setTitle(''); setDueDate(''); setPriority('medium'); setShowForm(false); setError('')
      setNewTaskCategory('General')
    } catch { setError('That task could not be saved. Try again.') }
  }

  const toggleTask = async (task: TaskItem) => {
    try {
      const updated = await api()?.update(task.id, { completed: Number(!task.completed) })
      if (updated) setTasks((current) => current.map((item) => item.id === task.id ? updated : item))
    } catch { setError('The task could not be updated.') }
  }

  const deleteTask = async (task: TaskItem) => {
    try { await api()?.delete(task.id); setTasks((current) => current.filter((item) => item.id !== task.id)) }
    catch { setError('The task could not be removed.') }
  }

  const renderTask = (task: TaskItem) => (
    <li key={task.id} draggable={editingTaskId !== task.id} onDragStart={() => setDraggedTaskId(task.id)} onDragEnd={() => setDraggedTaskId(null)} className={`task-row ${editingTaskId === task.id ? '' : 'cursor-grab'} ${task.completed ? 'task-completed' : ''} ${draggedTaskId === task.id ? 'opacity-40' : ''}`}>
      <button className="task-check" aria-label={task.completed ? `Reopen ${task.title}` : `Complete ${task.title}`} onClick={() => void toggleTask(task)}>
        {task.completed && <Check size={13} />}
      </button>
      <div className="task-row-copy">
        {editingTaskId === task.id ? (
          <input
            autoFocus
            value={taskTitleDraft}
            onChange={(event) => setTaskTitleDraft(event.target.value)}
            onBlur={() => void saveTaskTitle(task)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') { event.preventDefault(); event.currentTarget.blur() }
            }}
            aria-label="Edit task title"
            className="w-full rounded border border-line bg-background px-2 py-1 text-[13px] text-ink outline-none focus:border-accent"
          />
        ) : <p>{task.title}</p>}
        <div className="task-row-meta">
          <span className={`task-priority priority-${task.priority}`}>{task.priority}</span>
          {task.due_date && <time>{formatDue(task.due_date)}</time>}
        </div>
      </div>
      {editingTaskId !== task.id && <button className="task-delete" aria-label={`Edit ${task.title}`} title="Edit task title" onClick={() => { setEditingTaskId(task.id); setTaskTitleDraft(task.title) }}><Pencil size={13} /></button>}
      <button className="task-delete" aria-label={`Delete ${task.title}`} onClick={() => void deleteTask(task)}><Trash2 size={14} /></button>
    </li>
  )

  return (
    <div className="task-page">
      <header className="task-page-header">
        <div><h1>Tasks</h1><p>A clear place for the things you want to get done.</p></div>
        <button className="task-add-button" onClick={() => { setNewTaskCategory('General'); setShowForm((visible) => !visible) }}><Plus size={15} /> Add task</button>
      </header>

      {error && <p className="task-error" role="alert">{error}</p>}
      {showForm && <form className="task-form" onSubmit={(event) => void addTask(event)}>
        <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="What needs doing?" aria-label="Task title" />
        <label>Due <input type="date" value={dueDate} onChange={(event) => setDueDate(event.target.value)} /></label>
        <label>Priority <select value={priority} onChange={(event) => setPriority(event.target.value as TaskPriority)}><option value="low">Low</option><option value="medium">Normal</option><option value="high">High</option></select></label>
        <label>Category <select value={newTaskCategory} onChange={(event) => setNewTaskCategory(event.target.value)}>{categories.map((category) => <option key={category} value={category}>{category}</option>)}</select></label>
        <button type="submit" disabled={!title.trim()}>Save task</button>
      </form>}

      <form onSubmit={addCategory} className="mt-5 flex max-w-sm items-center gap-2">
        <input value={newCategory} onChange={(event) => setNewCategory(event.target.value)} placeholder="New category" aria-label="New task category" className="min-w-0 flex-1 rounded-md border border-line bg-background px-3 py-2 text-[12px] text-ink outline-none focus:border-accent" />
        <button type="submit" className="task-add-button" disabled={!newCategory.trim()}><Plus size={14} /> Add category</button>
      </form>
      <p className="mt-2 text-[11px] text-muted">Drag tasks between categories to organize them.</p>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {categories.map((category) => {
          const categoryTasks = orderedTasks.filter((task) => (taskCategories[task.id] || 'General') === category)
          return (
            <section key={category} onDragOver={(event) => event.preventDefault()} onDrop={() => dropTaskInCategory(category)} className="task-list-section task-category-checklist mt-0 min-h-32 rounded-lg border border-line bg-surface p-4">
              <div
                className={`task-category-header-wrap ${draggedCategory === category ? 'is-category-dragging' : ''}`}
                draggable={editingCategory !== category}
                onDragStart={(event) => {
                  event.stopPropagation()
                  setDraggedCategory(category)
                  event.dataTransfer.effectAllowed = 'move'
                }}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  event.stopPropagation()
                  if (draggedCategory) dropCategoryOn(category)
                  else dropTaskInCategory(category)
                }}
                onDragEnd={() => setDraggedCategory(null)}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {editingCategory === category ? (
                    <input
                      autoFocus
                      value={categoryTitleDraft}
                      onChange={(event) => setCategoryTitleDraft(event.target.value)}
                      onBlur={() => renameCategory(category)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') { event.preventDefault(); renameCategory(category) }
                        if (event.key === 'Escape') { setEditingCategory(null); setCategoryTitleDraft(category) }
                      }}
                      aria-label="Edit category title"
                      className="w-full min-w-0 rounded border border-line bg-background px-2 py-1 text-[12px] text-ink outline-none focus:border-accent"
                    />
                  ) : (
                    <>
                      <span className="truncate text-[12px] font-semibold text-ink">{category}</span>
                      <button type="button" onClick={() => { setEditingCategory(category); setCategoryTitleDraft(category) }} className="rounded p-1 text-muted hover:bg-surface-hover hover:text-ink" aria-label={`Edit ${category} category title`} title="Edit category title"><Pencil size={12} /></button>
                    </>
                  )}
                  <span className="task-category-count">{categoryTasks.length}</span>
                </div>
                {category !== 'General' && <button type="button" onClick={() => removeCategory(category)} className="task-category-delete" aria-label={`Remove ${category} category; move tasks to General`} title="Delete category"><Trash2 size={14} /></button>}
              </div>
              {categoryTasks.length ? <ul>{categoryTasks.map(renderTask)}</ul> : <p className="task-empty">Drop tasks here to organize them.</p>}
              <button type="button" className="task-category-add" onClick={() => { setNewTaskCategory(category); setShowForm(true) }}><Plus size={14} /> Add task to {category}</button>
            </section>
          )
        })}
      </div>
    </div>
  )
}
