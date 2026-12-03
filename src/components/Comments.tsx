import { useState, type FormEvent } from 'react'
import { useApp } from '../store/context'
import { formatAgo } from '../utils/format'
import { Avatar, Button, Card, Icon } from './ui'
import styles from './Comments.module.css'

// Комментарии к задаче (хранятся в браузере, пока на сервере нет такого метода)
export default function Comments({ taskId }: { taskId: string }) {
  const { comments, addComment, session } = useApp()
  const [text, setText] = useState('')
  const list = comments[taskId] ?? []

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!text.trim()) return
    addComment(taskId, text.trim())
    setText('')
  }

  return (
    <Card className={styles.card}>
      <h2 className={styles.title}>
        <Icon name="chat" /> Комментарии
        {list.length > 0 && <span className={styles.count}>{list.length}</span>}
      </h2>

      {list.length === 0 ? (
        <p className="muted">
          Пока никто не писал. Уточните детали или оставьте заметку к задаче.
        </p>
      ) : (
        <ul className={styles.list}>
          {list.map((c) => (
            <li key={c.id} className={styles.item}>
              <Avatar name={c.author} size={32} />
              <div className={styles.bubble}>
                <div className={styles.meta}>
                  <b>{c.author}</b>
                  <span className="muted">{formatAgo(c.at)}</span>
                </div>
                <p>{c.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className={styles.form} onSubmit={submit}>
        <Avatar name={session?.name ?? '?'} size={32} />
        <textarea
          aria-label="Новый комментарий"
          rows={2}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submit(e)
          }}
          placeholder="Написать комментарий… (⌘/Ctrl + Enter — отправить)"
        />
        <Button type="submit" size="sm" disabled={!text.trim()}>
          <Icon name="send" size={15} /> Отправить
        </Button>
      </form>
    </Card>
  )
}
