import { Link, useParams } from 'react-router-dom'
import Comments from '../components/Comments'
import StateView from '../components/StateView'
import { Avatar, Badge, Card, Icon, StatusBadge } from '../components/ui'
import type { IconName } from '../components/ui/Icon'
import { useTasks } from '../hooks/useTasks'
import { useApp } from '../store/context'
import TaskActions from './TaskActions'
import {
  formatDate,
  formatHours,
  formatMoney,
  rankInfo,
  viewStatus,
} from '../utils/format'
import { taskMeta } from '../utils/taskMeta'
import styles from './TaskDetailPage.module.css'

function Info({
  icon,
  label,
  children,
}: {
  icon: IconName
  label: string
  children: React.ReactNode
}) {
  return (
    <div className={styles.info}>
      <span className={styles.infoIcon}>
        <Icon name={icon} size={18} />
      </span>
      <div>
        <div className={styles.infoLabel}>{label}</div>
        <div className={styles.infoValue}>{children}</div>
      </div>
    </div>
  )
}

function Person({ name }: { name?: string }) {
  if (!name) return <span className="muted">Не назначено</span>
  return (
    <span className={styles.person}>
      <Avatar name={name} size={22} /> {name}
    </span>
  )
}

export default function TaskDetailPage() {
  const { id = '' } = useParams()
  const { data, error, loading, reload } = useTasks()
  const task = data?.find((t) => t.id === id)
  const app = useApp()
  const { myTasks, flags } = app
  const status = task ? viewStatus(task, myTasks) : 'open'
  const meta = task ? taskMeta(task, app) : undefined
  const rank = task ? rankInfo(task.rank) : undefined

  return (
    <>
      <Link to="/tasks" className={styles.back}>
        <Icon name="back" size={16} /> Все задачи
      </Link>
      <StateView loading={loading} error={error} onRetry={reload}>
        {!task && !loading && !error && (
          <p className="muted">Задача не найдена.</p>
        )}
        {task && meta && rank && (
          <>
            <Card className={styles.hero}>
              <div className={styles.badges}>
                <StatusBadge status={status} />
                <Badge tone="solid">Ранг {rank.key}</Badge>
                {flags[task.id] === 'help' && (
                  <Badge tone="outline">🙋 Нужна помощь</Badge>
                )}
                {flags[task.id] === 'hot' && (
                  <Badge tone="outline">🔥 Горящая</Badge>
                )}
              </div>
              <h1 className={styles.title}>{task.title}</h1>
              {task.description && (
                <p className={styles.desc}>{task.description}</p>
              )}
              <div className={styles.reward}>
                <span className="muted">Награда</span>
                <b>{formatMoney(task.price)}</b>
              </div>
            </Card>

            <div className={styles.infoGrid}>
              <Info icon="user" label="Кому назначено">
                <Person name={meta.assignee} />
              </Info>
              <Info icon="tag" label="Кто назначил">
                <Person name={meta.assignedBy} />
              </Info>
              <Info icon="shield" label="Кто проверяет">
                <Person name={meta.reviewer} />
              </Info>
              <Info icon="star" label="Ранг">
                {rank.key} · {rank.title.toLowerCase()}
              </Info>
              <Info icon="clock" label="Время на выполнение">
                {task.plannedHours ? (
                  formatHours(task.plannedHours)
                ) : (
                  <span className="muted">Не указано</span>
                )}
              </Info>
              <Info icon="calendar" label="Срок сдачи">
                {task.deadline ? (
                  formatDate(task.deadline)
                ) : (
                  <span className="muted">Без срока</span>
                )}
              </Info>
            </div>

            <div className={styles.columns}>
              <div className={styles.main}>
                <TaskActions task={task} status={status} />
                <Comments taskId={task.id} />
              </div>
              <div className={styles.side}>
                <Card>
                  <h2>Как начисляются баллы</h2>
                  <ol className={styles.steps}>
                    <li>
                      Проверяющий смотрит, что задача выполнена корректно. Если
                      нет — на доработку.
                    </li>
                    <li>
                      Сдали <b>раньше срока</b> — бонус за время.
                    </li>
                    <li>
                      Сдали <b>в срок</b> — цена без бонуса.
                    </li>
                    <li>
                      <b>Просрочили</b> — штраф (если он не отключён в группе).
                    </li>
                  </ol>
                  <p className={`muted ${styles.date}`}>
                    Создана: {formatDate(task.createdAt)}
                  </p>
                </Card>
              </div>
            </div>
          </>
        )}
      </StateView>
    </>
  )
}
