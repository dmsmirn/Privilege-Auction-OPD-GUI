import { useState, type FormEvent } from 'react'
import { Badge, Button, Card, Input } from '../components/ui'
import { useApp } from '../store/context'
import extra from './Extra.module.css'

// Схема «Авторизация»: настройка группы → приглашение участников
export default function GroupSettingsPage() {
  const app = useApp()
  const { group, rules, members } = app
  const [name, setName] = useState('')
  const [copied, setCopied] = useState(false)
  const isAdmin = group?.isAdmin ?? false
  const link = `${window.location.origin}/groups?code=${group?.code ?? ''}`

  function add(e: FormEvent) {
    e.preventDefault()
    app.addMember(name.trim())
    setName('')
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      <h1>Настройка группы</h1>
      <p className="page-lead">
        «{group?.name}» {isAdmin && <Badge tone="solid">Админ</Badge>}
      </p>

      <div className="grid">
        <Card className={extra.stack}>
          <h2 style={{ margin: 0 }}>Приглашение</h2>
          <div className="muted">Код группы</div>
          <div className={extra.price}>{group?.code}</div>
          <Button variant="secondary" onClick={copy}>
            {copied ? 'Ссылка скопирована' : 'Скопировать ссылку'}
          </Button>
        </Card>

        <Card className={extra.stack}>
          <h2 style={{ margin: 0 }}>Участники</h2>
          {members.length === 0 && (
            <p className="muted" style={{ margin: 0 }}>
              Пока никого. Добавьте участников, чтобы распределять между ними
              задачи.
            </p>
          )}
          <ul className={extra.journal}>
            {members.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
          {isAdmin && (
            <form className={extra.row} onSubmit={add}>
              <Input
                aria-label="Имя участника"
                placeholder="Имя участника"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <Button type="submit" disabled={!name.trim()}>
                Добавить
              </Button>
            </form>
          )}
        </Card>

        <Card className={extra.stack}>
          <h2 style={{ margin: 0 }}>Правила</h2>
          <label className={extra.check}>
            <input
              type="checkbox"
              checked={rules.penaltyOff}
              disabled={!isAdmin}
              onChange={(e) => app.setRules({ penaltyOff: e.target.checked })}
            />
            <span>
              <b>Отключить штраф</b>
              <br />
              <span className="muted">За просрочку баллы не снимаются</span>
            </span>
          </label>
          <label className={extra.check}>
            <input
              type="checkbox"
              checked={rules.burnOff}
              disabled={!isAdmin}
              onChange={(e) => app.setRules({ burnOff: e.target.checked })}
            />
            <span>
              <b>Отключить сгорание баллов</b>
              <br />
              <span className="muted">
                После аукциона остаток не сгорает на 50%
              </span>
            </span>
          </label>
          {!isAdmin && (
            <p className="muted" style={{ margin: 0 }}>
              Менять правила может только админ.
            </p>
          )}
        </Card>
      </div>
    </>
  )
}
