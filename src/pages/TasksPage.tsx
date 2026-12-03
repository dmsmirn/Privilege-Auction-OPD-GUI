import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import StateView from '../components/StateView'
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  Input,
  StatusBadge,
} from '../components/ui'
import { useTasks } from '../hooks/useTasks'
import { useApp } from '../store/context'
import type { Task, TaskRank } from '../types'
import {
  formatHours,
  formatMoney,
  formatShortDate,
  RANKS,
  viewStatus,
  type ViewStatus,
} from '../utils/format'
import { taskMeta } from '../utils/taskMeta'
import styles from './TasksPage.module.css'
import extra from './Extra.module.css'

type Filter = 'all' | 'mine' | ViewStatus

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'Все' },
  { value: 'mine', label: 'Мои' },
  { value: 'open', label: 'Свободные' },
  { value: 'in_progress', label: 'В работе' },
  { value: 'review', label: 'На проверке' },
  { value: 'done', label: 'Выполненные' },
]

// Схема «Авторизация»: создание задач для планировщика → распределение между участниками
function CreateTask({ onDone }: { onDone: () => void }) {
  const { members, session, createTask } = useApp()
  const me = session?.name ?? 'Админ'
  const people = [me, ...members]
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [basePrice, setBasePrice] = useState('')
  const [rank, setRank] = useState<TaskRank>('C')
  const [assignee, setAssignee] = useState('')
  const [reviewer, setReviewer] = useState(me)
  const [hours, setHours] = useState('')
  const [deadline, setDeadline] = useState('')
  const [error, setError] = useState<string>()

  function submit(e: FormEvent) {
    e.preventDefault()
    const price = Math.floor(Number(basePrice))
    const h = hours ? Math.floor(Number(hours)) : undefined
    if (!title.trim()) return setError('Введите название задачи')
    if (!price || price <= 0)
      return setError('Базовая цена — число больше нуля')
    if (h !== undefined && (!h || h <= 0))
      return setError('Время на выполнение — целое число часов')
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
      plannedHours: h,
      deadline: deadline ? new Date(deadline).toISOString() : undefined,
      assignedBy: me,
      reviewer,
      assignee: assignee || undefined,
    }
    createTask(task, assignee || undefined)
    onDone()
  }

  return (
    <Card className={styles.create}>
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
          <label className={extra.field}>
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
          </label>
        </div>
        <div className={extra.formGrid}>
          <Input
            label="Время на выполнение, часов"
            inputMode="numeric"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
          <Input
            label="Срок сдачи"
            type="datetime-local"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
          />
        </div>
        <div className={extra.formGrid}>
          <label className={extra.field}>
            <span className={extra.label}>Кому назначить</span>
            <select
              className={extra.select}
              value={assignee}
              onChange={(e) => setAssignee(e.target.value)}
            >
              <option value="">Всем (общая лента)</option>
              {people.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label className={extra.field}>
            <span className={extra.label}>Кто проверяет</span>
            <select
              className={extra.select}
              value={reviewer}
              onChange={(e) => setReviewer(e.target.value)}
            >
              {people.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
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

export default function TasksPage() {
  const { data, error, loading, reload } = useTasks()
  const app = useApp()
  const { myTasks, flags, group, comments } = app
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

  const all = (data ?? []).map((t) => ({
    ...t,
    view: viewStatus(t, myTasks),
    flag: flags[t.id],
  }))
  const count = (f: Filter) =>
    all.filter((t) =>
      f === 'all' ? true : f === 'mine' ? t.id in myTasks : t.view === f,
    ).length
  const tasks = all
    .filter((t) => {
      if (filter === 'all') return true
      if (filter === 'mine') return t.id in myTasks
      return t.view === filter
    })
    // «нужна помощь» и «горящие» — наверх ленты
    .sort((a, b) => Number(Boolean(b.flag)) - Number(Boolean(a.flag)))

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>Задачи</h1>
          <p className="page-lead">
            Общая лента задач группы: кому назначено, кто проверяет и сколько
            времени дано.
          </p>
        </div>
        {group?.isAdmin && !creating && (
          <Button onClick={() => setCreating(true)}>
            <Icon name="plus" size={16} /> Создать задачу
          </Button>
        )}
      </div>

      {group?.isAdmin && creating && (
        <CreateTask onDone={() => setCreating(false)} />
      )}

      <div className={styles.filters}>
        {FILTERS.map((f) => (
          <button
            key={f.value}
            className={
              filter === f.value
                ? `${styles.chip} ${styles.chipActive}`
                : styles.chip
            }
            onClick={() => setFilter(f.value)}
          >
            {f.label}
            <span>{count(f.value)}</span>
          </button>
        ))}
      </div>

      <StateView loading={loading} error={error} onRetry={reload}>
        {tasks.length === 0 ? (
          <EmptyState icon="list" title="Здесь пока пусто">
            {filter === 'mine'
              ? 'Вы пока не взяли ни одной задачи. Выберите свободную в общей ленте.'
              : 'В этой категории задач нет.'}
          </EmptyState>
        ) : (
          <div className={styles.grid}>
            {tasks.map((t) => {
              const meta = taskMeta(t, app)
              const nComments = comments[t.id]?.length ?? 0
              return (
                <Link key={t.id} to={`/tasks/${t.id}`} className={styles.link}>
                  <Card
                    className={
                      t.flag ? `${styles.card} ${styles.flagged}` : styles.card
                    }
                  >
                    <div className={styles.top}>
                      <StatusBadge status={t.view} />
                      <Badge tone="solid">Ранг {t.rank ?? '—'}</Badge>
                      {t.flag === 'help' && <Badge tone="outline">🙋</Badge>}
                      {t.flag === 'hot' && <Badge tone="outline">🔥</Badge>}
                    </div>
                    <h2 className={styles.title}>{t.title}</h2>
                    <p className={`muted ${styles.desc}`}>{t.description}</p>

                    <dl className={styles.meta}>
                      <div>
                        <dt>
                          <Icon name="user" size={14} /> Исполнитель
                        </dt>
                        <dd>
                          {meta.assignee ? (
                            <>
                              <Avatar name={meta.assignee} size={18} />{' '}
                              {meta.assignee}
                            </>
                          ) : (
                            <span className="muted">не назначено</span>
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt>
                          <Icon name="shield" size={14} /> Проверяет
                        </dt>
                        <dd>{meta.reviewer}</dd>
                      </div>
                      <div>
                        <dt>
                          <Icon name="clock" size={14} /> Время
                        </dt>
                        <dd>
                          {t.plannedHours ? (
                            formatHours(t.plannedHours)
                          ) : (
                            <span className="muted">—</span>
                          )}
                          {t.deadline && (
                            <span className="muted">
                              {' '}
                              · до {formatShortDate(t.deadline)}
                            </span>
                          )}
                        </dd>
                      </div>
                    </dl>

                    <div className={styles.footer}>
                      <div className={styles.price}>{formatMoney(t.price)}</div>
                      {nComments > 0 && (
                        <span className={`muted ${styles.comments}`}>
                          <Icon name="chat" size={15} /> {nComments}
                        </span>
                      )}
                    </div>
                  </Card>
                </Link>
              )
            })}
          </div>
        )}
      </StateView>
    </>
  )
}
