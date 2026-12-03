import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, Card, Input } from '../components/ui'
import { useBalance } from '../hooks/useBalance'
import { useApp } from '../store/context'
import type { Task } from '../types'
import { formatMoney, type ViewStatus } from '../utils/format'
import { helpAvailability } from '../utils/rules'
import styles from './TaskDetailPage.module.css'

// Блок действий по схемам «Контроль и оценка» и «Форс-мажор и Помощь»
export default function TaskActions({
  task,
  status,
}: {
  task: Task
  status: ViewStatus
}) {
  const app = useApp()
  const id = task.id
  const { balance } = useBalance()
  const [helpOpen, setHelpOpen] = useState(false)
  const [reward, setReward] = useState('')
  const [helpError, setHelpError] = useState<string>()
  const attempts = app.attempts[id] ?? 0
  const avail = helpAvailability(task, attempts, app.startedAt[id])
  const [fmOpen, setFmOpen] = useState(false)
  const [reason, setReason] = useState('')
  const mine = id in app.myTasks
  const fmReason = app.forceMajeure[id]
  const isAdmin = app.group?.isAdmin ?? false

  if (status === 'open') {
    return (
      <Card className={styles.actions}>
        <h2>Взять задачу?</h2>
        <p className="muted">После выполнения баллы начислятся на ваш счёт.</p>
        <Button onClick={() => app.takeTask(id)}>Взять задачу</Button>
      </Card>
    )
  }

  if (status === 'review') {
    return (
      <Card className={styles.actions}>
        <h2>На проверке</h2>
        <p className="muted">
          Админ проверит, что задача выполнена корректно. Если нет — её вернут
          на доработку.
        </p>
        {isAdmin && (
          <Link to="/review">
            <Button>Открыть проверку (админ)</Button>
          </Link>
        )}
      </Card>
    )
  }

  if (status === 'done' || !mine) {
    return (
      <Card className={styles.actions}>
        <h2>
          {status === 'done'
            ? 'Задача выполнена'
            : 'Задачу выполняет другой участник'}
        </h2>
        {status !== 'done' && app.flags[id] !== 'help' && (
          <p className="muted">
            Если он попросит помощи, задача появится в ленте с отметкой.
          </p>
        )}
      </Card>
    )
  }

  // задача в работе у текущего пользователя
  return (
    <Card className={styles.actions}>
      <h2>Задача у вас в работе</h2>
      <Button onClick={() => app.submitTask(id)}>Сдать на проверку</Button>

      <div className={styles.trouble}>
        <b>Возникли трудности?</b>
        <div className={styles.troubleButtons}>
          <Button
            variant="secondary"
            size="sm"
            disabled={app.flags[id] === 'help' || !avail.ok}
            title={avail.reason}
            onClick={() => setHelpOpen(true)}
          >
            {app.flags[id] === 'help' ? 'Помощь запрошена' : '🙋 Помощь'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            disabled={Boolean(fmReason)}
            onClick={() => setFmOpen(true)}
          >
            ⚠️ Форс-мажор
          </Button>
        </div>
        {app.flags[id] !== 'help' && !avail.ok && (
          <p className="muted">{avail.reason}</p>
        )}
        {attempts > 0 && <p className="muted">Неудачных попыток: {attempts}</p>}
        {app.flags[id] === 'help' && (
          <p className="muted">
            Задача размещена в публичной ленте помощи.{' '}
            <Link to="/help">Открыть ленту</Link>
          </p>
        )}
      </div>

      {helpOpen && app.flags[id] !== 'help' && (
        <form
          className={styles.fm}
          onSubmit={(e) => {
            e.preventDefault()
            const value = Math.floor(Number(reward))
            if (!value || value <= 0)
              return setHelpError('Введите награду числом')
            if (balance === undefined || value > balance) {
              return setHelpError(
                `Недостаточно баллов на счёте (есть ${formatMoney(balance ?? 0)})`,
              )
            }
            app.askHelp({ id, title: task.title }, value)
            setHelpOpen(false)
          }}
        >
          <Input
            label="Награда помощнику из вашего счёта"
            inputMode="numeric"
            value={reward}
            onChange={(e) => setReward(e.target.value)}
            error={helpError}
          />
          <div className={styles.troubleButtons}>
            <Button type="submit" size="sm">
              Разместить в ленте
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setHelpOpen(false)}
            >
              Отмена
            </Button>
          </div>
        </form>
      )}

      {fmOpen && !fmReason && (
        <form
          className={styles.fm}
          onSubmit={(e) => {
            e.preventDefault()
            if (!reason.trim()) return
            app.sendForceMajeure(id, reason.trim())
            setFmOpen(false)
          }}
        >
          <label htmlFor="fm-reason">
            <b>Причина для админа</b>
          </label>
          <textarea
            id="fm-reason"
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Например: заболел, не смогу выполнить в срок"
          />
          <div className={styles.troubleButtons}>
            <Button type="submit" size="sm" disabled={!reason.trim()}>
              Отправить админу
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setFmOpen(false)}
            >
              Отмена
            </Button>
          </div>
        </form>
      )}

      {fmReason && (
        <div className={styles.fmSent}>
          <b>Форс-мажор отправлен админу</b>
          <p className="muted">
            «{fmReason}». Если админ одобрит — задача станет «горящей» и уйдёт в
            ленту. Если нет — останется у вас.
          </p>
          {isAdmin && (
            <div className={styles.troubleButtons}>
              <Button
                size="sm"
                onClick={() => app.resolveForceMajeure(id, true)}
              >
                Одобрить (админ)
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => app.resolveForceMajeure(id, false)}
              >
                Отклонить
              </Button>
            </div>
          )}
        </div>
      )}
    </Card>
  )
}
