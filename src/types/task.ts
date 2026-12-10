export type TaskPriority = 'low' | 'medium' | 'high'

export interface Task {
  id: number
  title: string
  due_date: string | null
  priority: TaskPriority
  completed: number
  created_at: string
  updated_at: string
}
