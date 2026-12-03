import { useState } from 'react'
import { Link } from 'react-router-dom'
import StateView from '../components/StateView'
import { Badge, Button, Card, Input } from '../components/ui'
import { useTasks } from '../hooks/useTasks'
import { useApp } from '../store/context'
import type { Task } from '../types'
import { formatMoney } from '../utils/format'
import { calcReward, type Timing } from '../utils/rules'
import extra from './Extra.module.css'

function ReviewCard({ task }: { task: Task }) {
  const app = useApp()
  const [timing, setTiming] = useState<Timing>('ontime')
  const [overdue, setOverdue] = useState('20')
  const { reward, note } = calcReward(
    task,
    timing,
    Number(overdue) || 0,
    app.rules.penaltyOff,
  )
  return (
    <Card className={extra.stack}>
      <div className={extra.row}>
        <Badge tone="solid">На проверке</Badge>
        <Badge tone="muted">Ранг {task.rank}</Badge>
        {(app.attempts[task.id] ?? 0) > 0 && (
          <Badge tone="muted">
            Попыток: {(app.attempts[task.id] ?? 0) + 1}
          </Badge>
        )}
      </div>
      <h2 style={{ margin: 0 }}>
        <Link to={`/tasks/${task.id}`}>{task.title}</Link>
      </h2>
      <label className={extra.field}>
        <span className={extra.label}>Когда сдано</span>
        <select
          className={extra.select}
          value={timing}
          onChange={(e) => setTiming(e.target.value as Timing)}
        >
          <option value="early">Раньше срока (бонус по времени)</option>
          <option value="ontime">В срок (без бонуса)</option>
          <option value="late">
            С опозданием
            {app.rules.penaltyOff ? ' (штраф отключён)' : ' (штраф)'}
          </option>
        </select>
      </label>
      {timing === 'late' && !app.rules.penaltyOff && (
        <Input
          label="Насколько просрочено, % от планового времени"
          inputMode="numeric"
          value={overdue}
          onChange={(e) => setOverdue(e.target.value)}
        />
      )}
      <div className={extra.price}>{formatMoney(reward)}</div>
      <div className="muted">
        {note}. Расчёт по формулам из docs/scoring.md.
      </div>
      <div className={extra.row}>
        <Button onClick={() => app.acceptTask(task.id, reward, task.title)}>
          Выполнено корректно: начислить
        </Button>
        <Button variant="secondary" onClick={() => app.rejectTask(task.id)}>
          Переделывать
        </Button>
      </div>
    </Card>
  )
}

// Схема «Контроль и оценка выполнения задач модератором»
export default function ReviewPage() {
  const { data, error, loading, reload } = useTasks()
  const { myTasks } = useApp()
  const queue = (data ?? []).filter((t) => myTasks[t.id] === 'review')
  return (
    <>
      <h1>Проверка</h1>
      <p className="page-lead">
        Модератор проверяет, что задача выполнена корректно. Если нет — задача
        возвращается на доработку, а попытка засчитывается. Затем учитывается
        срок: бонус за время, штраф или ничего.
      </p>
      <StateView loading={loading} error={error} onRetry={reload}>
        {queue.length === 0 ? (
          <p className="muted">Сданных на проверку задач пока нет.</p>
        ) : (
          <div className="grid">
            {queue.map((t) => (
              <ReviewCard key={t.id} task={t} />
            ))}
          </div>
        )}
      </StateView>
    </>
  )
}
