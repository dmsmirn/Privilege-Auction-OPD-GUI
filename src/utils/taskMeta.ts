import type { AppState } from '../store/context'
import type { Task } from '../types'

// Кому назначено, кто назначил и кто проверяет.
// Если сервер этих полей не присылает — показываем разумные значения по умолчанию.
export function taskMeta(task: Task, app: AppState) {
  const admin = 'Админ группы'
  const me = app.session?.name
  return {
    assignee:
      app.assignees[task.id] ??
      task.assignee ??
      (task.id in app.myTasks ? me : undefined),
    assignedBy: task.assignedBy ?? admin,
    reviewer: task.reviewer ?? task.assignedBy ?? admin,
  }
}
