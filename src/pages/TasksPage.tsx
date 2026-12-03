import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import StateView from '../components/StateView'
import { Badge, Button, Card, Input } from '../components/ui'
import { useTasks } from '../hooks/useTasks'
import { useApp } from '../store/context'
import type { Task, TaskRank } from '../types'
import {
  formatMoney,
  RANKS,
  STATUS_LABEL,
  viewStatus,
  type ViewStatus,
} from '../utils/format'
import styles from './TasksPage.module.css'
import extra from './Extra.module.css'

// Схема «Авторизация»: создание задач для планировщика → распределение между участниками
function CreateTask({ onDone }: { onDone: () => void }) {
  const { members, session, createTask } = useApp()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [basePrice, setBasePrice] = useState('')
  const [rank, setRank] = useState<TaskRank>('C')
  const [assignee, setAssignee] = useState('')
  const [error, setError] = useState<string>()

  function submit(e: FormEvent) {
    e.preventDefault()
    const price = Math.floor(Number(basePrice))
    if (!title.trim()) return setError('Введите название задачи')
    if (!price || price <= 0)
      return setError('Базовая цена — число больше нуля')
    const task: Task = {
      id: `local-${Date.now()}`,
      title: title.trim(),
      description: description.trim(),
      basePrice: price,
      rank,
      k1: 1,
      k2: 1,
      k3: 1,
      price: price + RANKS[rank].m,
      status: 'open',
      createdAt: new Date().toISOString(),
    }
    createTask(task, assignee || undefined)
    onDone()
  }

  return (
    <Card style={{ marginBottom: 24 }}>
      <h2>Новая задача</h2>
      <form className={extra.form} onSubmit={submit}>
        <Input
          label="Название"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <Input
          label="Описание"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <div className={extra.formGrid}>
          <Input
            label="Базовая цена"
            inputMode="numeric"
            value={basePrice}
            onChange={(e) => setBasePrice(e.target.value)}
          />
          <div>
            <span className={extra.label}>Ранг</span>
            <select
              className={extra.select}
              value={rank}
              onChange={(e) => setRank(e.target.value as TaskRank)}
            >
              {(Object.keys(RANKS) as TaskRank[]).map((r) => (
                <option key={r} value={r}>
                  {r} · {RANKS[r].title} ({RANKS[r].range})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <span className={extra.label}>Кому назначить</span>
          <select
            className={extra.select}
            value={assignee}
            onChange={(e) => setAssignee(e.target.value)}
          >
            <option value="">Всем (общая лента)</option>
            {[session?.name, ...members]
              .filter((m): m is string => Boolean(m))
              .map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
          </select>
        </div>
        {error && <p className={extra.error}>{error}</p>}
        <div className={extra.row}>
          <Button type="submit">Создать</Button>
          <Button type="button" variant="secondary" onClick={onDone}>
            Отмена
          </Button>
        </div>
      </form>
    </Card>
  )
}

type Filter = 'all' | 'mine' | ViewStatus

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'mine', label: 'Мои' },
  { value: 'open', label: 'Свободные' },
  { value: 'in_progress', label: 'В работе' },
  { value: 'done', label: 'Выполненные' },
]

export default function TasksPage() {
  const { data, error, loading, reload } = useTasks()
  const { myTasks, flags, group, assignees } = useApp()
  const [creating, setCreating] = useState(false)
  const [params, setParams] = useSearchParams()
  const filter: Filter = params.get('mine')
    ? 'mine'
    : ((params.get('status') as Filter | null) ?? 'all')

  function setFilter(f: Filter) {
    if (f === 'all') setParams({})
    else if (f === 'mine') setParams({ mine: '1' })
    else setParams({ status: f })
  }

  const tasks = (data ?? [])
    .map((t) => ({ ...t, view: viewStatus(t, myTasks), flag: flags[t.id] }))
    .filter((t) => {
      if (filter === 'all') return true
      if (filter === 'mine') return t.id in myTasks
      return t.view === filter
    })
    // «нужна помощь» и «горящие» — наверх ленты
    .sort((a, b) => Number(Boolean(b.flag)) - Number(Boolean(a.flag)))

  return (
    <>
      <h1>Задачи</h1>
      <p className="page-lead">
        Общая лента задач группы. Награда зависит от ранга задачи, сил, скорости
        и числа попыток — её считает сервер.
      </p>

      {group?.isAdmin &&
        (creating ? (
          <CreateTask onDone={() => setCreating(false)} />
        ) : (
          <Button
            style={{ marginBottom: 16 }}
            onClick={() => setCreating(true)}
          >
            + Создать задачу
          </Button>
        ))}

      <div className={styles.filters}>
        {FILTERS.map((f) => (
          <Button
            key={f.value}
            size="sm"
            variant={filter === f.value ? 'primary' : 'secondary'}
            onClick={() => setFilter(f.value)}
          >
            {f.label}
          </Button>
        ))}
      </div>

      <StateView loading={loading} error={error} onRetry={reload}>
        {tasks.length === 0 ? (
          <p className="muted">
            {filter === 'mine'
              ? 'Вы пока не взяли ни одной задачи.'
              : 'В этой категории задач пока нет.'}
          </p>
        ) : (
          <div className="grid">
            {tasks.map((t) => (
              <Link key={t.id} to={`/tasks/${t.id}`} className={styles.link}>
                <Card
                  className={
                    t.flag ? `${styles.card} ${styles.flagged}` : styles.card
                  }
                >
                  <div className={styles.top}>
                    <Badge tone={t.view === 'open' ? 'solid' : 'outline'}>
                      {STATUS_LABEL[t.view]}
                    </Badge>
                    {t.flag === 'help' && (
                      <Badge tone="outline">🙋 Нужна помощь</Badge>
                    )}
                    {t.flag === 'hot' && (
                      <Badge tone="outline">🔥 Горящая</Badge>
                    )}
                    <Badge tone="muted">Ранг {t.rank ?? '—'}</Badge>
                    {t.id in myTasks && <Badge tone="muted">Моя</Badge>}
                    {assignees[t.id] && (
                      <Badge tone="muted">Для: {assignees[t.id]}</Badge>
                    )}
                  </div>
                  <h2 className={styles.title}>{t.title}</h2>
                  <p className={`muted ${styles.desc}`}>{t.description}</p>
                  <div className={styles.price}>{formatMoney(t.price)}</div>
                  <div className="muted">
                    Базовая цена: {formatMoney(t.basePrice)}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </StateView>
    </>
  )
}
