import { useState } from 'react'
import { Badge, Button, Card } from '../components/ui'
import { useApp, HELP_SLOTS } from '../store/context'
import { formatMoney } from '../utils/format'
import { respondCheck } from '../utils/rules'
import extra from './Extra.module.css'

const STATUS = {
  open: 'Ищет помощника',
  working: 'Совместная работа',
  review: 'На проверке',
  done: 'Выполнено',
} as const

// Схемы «Кнопка Помощь» и «Отклик помощника»: публичная лента запросов,
// отклик (до двух мест), совместная работа, проверка модератором
export default function HelpPage() {
  const app = useApp()
  const me = app.session?.name ?? 'Я'
  const isAdmin = app.group?.isAdmin ?? false
  const [messages, setMessages] = useState<Record<string, string>>({})

  function respond(id: string) {
    const req = app.helpRequests.find((r) => r.id === id)
    if (!req) return
    const check = respondCheck(req, me, app.helpedAt, HELP_SLOTS)
    if (!check.ok) return setMessages((m) => ({ ...m, [id]: check.reason }))
    app.joinHelp(id)
    setMessages((m) => ({ ...m, [id]: '' }))
  }

  return (
    <>
      <h1>Помощь</h1>
      <p className="page-lead">
        Публичная лента задач, с которыми участникам нужна помощь. Помогать
        можно вдвоём; одному человеку нельзя помогать два дня подряд.
      </p>

      {app.helpRequests.length === 0 ? (
        <p className="muted">Запросов помощи пока нет.</p>
      ) : (
        <div className="grid">
          {app.helpRequests.map((r) => {
            const mine = r.owner === me
            const iHelp = r.helpers.includes(me)
            const free = HELP_SLOTS - r.helpers.length
            return (
              <Card key={r.id} className={extra.stack}>
                <div className={extra.row}>
                  <Badge tone={r.status === 'open' ? 'solid' : 'outline'}>
                    {STATUS[r.status]}
                  </Badge>
                  {mine && <Badge tone="muted">Моя</Badge>}
                  {r.demo && <Badge tone="muted">Пример</Badge>}
                </div>
                <h2 style={{ margin: 0 }}>{r.title}</h2>
                <div className="muted">Просит: {r.owner}</div>
                <div className={extra.price}>{formatMoney(r.reward)}</div>
                <div className="muted">
                  Помощники:{' '}
                  {r.helpers.length ? r.helpers.join(', ') : 'пока нет'}
                  {r.status === 'open' && ` · свободно мест: ${free}`}
                </div>

                {r.status === 'open' && !mine && !iHelp && (
                  <Button onClick={() => respond(r.id)}>Откликнуться</Button>
                )}
                {(r.status === 'working' ||
                  (r.status === 'open' && r.helpers.length > 0)) &&
                  (mine || iHelp) && (
                    <Button onClick={() => app.submitHelp(r.id)}>
                      Отправить на проверку модератору
                    </Button>
                  )}
                {r.status === 'review' && isAdmin && (
                  <div className={extra.row}>
                    <Button size="sm" onClick={() => app.acceptHelp(r.id)}>
                      Выполнено корректно
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => app.rejectHelp(r.id)}
                    >
                      Переделать
                    </Button>
                  </div>
                )}
                {r.status === 'review' && !isAdmin && (
                  <p className="muted" style={{ margin: 0 }}>
                    Ждёт решения модератора.
                  </p>
                )}
                {messages[r.id] && (
                  <p className={extra.error}>{messages[r.id]}</p>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
