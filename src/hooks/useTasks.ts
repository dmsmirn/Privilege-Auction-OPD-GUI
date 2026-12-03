import { useMemo } from 'react'
import { getTasks } from '../api'
import { useApp } from '../store/context'
import type { Task } from '../types'
import { useFetch } from './useFetch'

// Задачи сервера + задачи, которые админ создал на сайте
export function useTasks() {
  const res = useFetch(getTasks)
  const { localTasks } = useApp()
  const data = useMemo<Task[] | undefined>(
    () => (res.data ? [...localTasks, ...res.data] : undefined),
    [res.data, localTasks],
  )
  // если сервер недоступен, локальные задачи всё равно можно показать
  const offlineData =
    res.error && localTasks.length > 0 ? localTasks : undefined
  return {
    ...res,
    data: data ?? offlineData,
    error: offlineData ? undefined : res.error,
    offline: Boolean(res.error),
  }
}
