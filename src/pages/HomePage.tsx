import { Link } from 'react-router-dom'
import { getLots } from '../api'
import { Badge, Card, Icon } from '../components/ui'
import type { IconName } from '../components/ui/Icon'
import { useBalance } from '../hooks/useBalance'
import { useFetch } from '../hooks/useFetch'
import { useTasks } from '../hooks/useTasks'
import { useApp } from '../store/context'
import { formatMoney, isPast, timeLeft, viewStatus } from '../utils/format'
import styles from './HomePage.module.css'

export default function HomePage() {
  const { session, group, myTasks, helpRequests, localLots, auctionPublished } =
    useApp()
  const tasks = useTasks()
  const me = useBalance()
  const lots = useFetch(getLots)

  const all = tasks.data ?? []
  const open = all.filter((t) => viewStatus(t, myTasks) === 'open').length
  const mine = Object.values(myTasks).filter((s) => s === 'in_progress').length
  const review = Object.values(myTasks).filter((s) => s === 'review').length
  const needHelp = helpRequests.filter((r) => r.status === 'open').length
  const activeLots = (lots.data ?? []).filter((l) => !isPast(l.endsAt))
  const nearest = [...activeLots].sort((a, b) =>
    a.endsAt.localeCompare(b.endsAt),
  )[0]
  const auctionValue = nearest
    ? timeLeft(nearest.endsAt)
    : auctionPublished && localLots.some((l) => !l.closed)
      ? 'идут торги'
      : 'ожидание'
  const offline = tasks.error ?? me.error

  // Общая блок-схема: задачи → выполнение → накопление баллов → аукцион / магазин
  const steps: {
    to: string
    icon: IconName
    title: string
    text: string
    value: string
  }[] = [
    {
      to: '/tasks',
      icon: 'list',
      title: 'Задачи',
      text: group?.isAdmin
        ? 'Создавайте задачи и распределяйте их между участниками.'
        : 'Берите задачи из общей ленты.',
      value: tasks.data ? `${open} свободно` : '—',
    },
    {
      to: '/tasks?mine=1',
      icon: 'check',
      title: 'Выполнение',
      text: 'Сложно? Нажмите «Помощь» или «Форс-мажор» в задаче.',
      value: `${mine} в работе${review ? ` · ${review} на проверке` : ''}`,
    },
    {
      to: '/me',
      icon: 'star',
      title: 'Баллы',
      text: 'За задачи баллы копятся на счёте: бонус за скорость, штраф за просрочку.',
      value: me.balance !== undefined ? formatMoney(me.balance) : '—',
    },
    {
      to: '/auction',
      icon: 'gavel',
      title: 'Аукцион и магазин',
      text: 'Тратьте баллы на привилегии. После аукциона 50% остатка сгорает.',
      value: auctionValue,
    },
  ]

  return (
    <>
      <section className={styles.hero}>
        <div>
          <span className={styles.eyebrow}>
            Группа «{group?.name}»{' '}
            {group?.isAdmin && <Badge tone="outline">Админ</Badge>}
          </span>
          <h1 className={styles.title}>Привет, {session?.name}!</h1>
          <p className={styles.sub}>
            Выполняйте задачи, копите баллы и выигрывайте привилегии.
          </p>
          <div className={styles.actions}>
            <Link to="/tasks" className={styles.primary}>
              К задачам <Icon name="arrow" size={16} />
            </Link>
            <Link to="/groups" className={styles.ghost}>
              Сменить группу
            </Link>
            <Link to="/group" className={styles.ghost}>
              Настройки
            </Link>
          </div>
        </div>
        <div className={styles.balance}>
          <span>Ваш баланс</span>
          <b>{me.balance !== undefined ? formatMoney(me.balance) : '—'}</b>
          <small>
            {open} свободных задач · {needHelp} запросов помощи
          </small>
        </div>
      </section>

      {offline && (
        <p className={styles.offline}>
          Сервер недоступен: часть данных не загрузилась. Запустите C++-сервер.
        </p>
      )}

      <ol className={styles.path}>
        {steps.map((s, i) => (
          <li key={s.title}>
            <Link to={s.to} className={styles.link}>
              <Card className={styles.step}>
                <div className={styles.stepTop}>
                  <span className={styles.icon}>
                    <Icon name={s.icon} size={20} />
                  </span>
                  <span className={styles.num}>{i + 1}</span>
                </div>
                <h2 className={styles.stepTitle}>{s.title}</h2>
                <p className={`muted ${styles.text}`}>{s.text}</p>
                <div className={styles.value}>{s.value}</div>
              </Card>
            </Link>
          </li>
        ))}
      </ol>

      {needHelp > 0 && (
        <Card className={styles.help}>
          <Icon name="help" size={22} />
          <b>Нужна помощь: {needHelp}</b>
          <span className="muted">
            Задачи с этой отметкой видны всем в публичной ленте.
          </span>
          <Link to="/help">Открыть ленту →</Link>
        </Card>
      )}
    </>
  )
}
