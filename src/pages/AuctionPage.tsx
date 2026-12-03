import { useState, type FormEvent } from 'react'
import { ApiError, getLots, placeBid } from '../api'
import StateView from '../components/StateView'
import { Badge, Button, Card, Input } from '../components/ui'
import { useBalance } from '../hooks/useBalance'
import { useFetch } from '../hooks/useFetch'
import { useApp, type LocalLot } from '../store/context'
import type { Lot } from '../types'
import { startPrice } from '../utils/rules'
import extra from './Extra.module.css'
import { formatDate, formatMoney, isPast, timeLeft } from '../utils/format'
import styles from './AuctionPage.module.css'

function LotCard({
  lot,
  onChanged,
  local,
  balance,
}: {
  lot: Lot | LocalLot
  onChanged: () => void
  local?: boolean
  balance?: number
}) {
  const app = useApp()
  const localLot = local ? (lot as LocalLot) : undefined
  const [amount, setAmount] = useState('')
  const [error, setError] = useState<string>()
  const [sending, setSending] = useState(false)
  const [showBids, setShowBids] = useState(false)
  const closed = localLot ? localLot.closed : isPast(lot.endsAt)
  const min = localLot
    ? lot.currentBid > 0
      ? lot.currentBid + 1
      : localLot.startPrice
    : 0

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(undefined)
    const value = Number(amount.replace(',', '.'))
    if (!amount || Number.isNaN(value)) {
      setError('Введите сумму числом')
      return
    }
    if (localLot) {
      if (value < min) {
        setError(`Ставка должна быть не меньше ${min}`)
        return
      }
      if (balance === undefined || value > balance) {
        setError('Недостаточно баллов на счёте')
        return
      }
      app.placeLocalBid(lot.id, Math.floor(value))
      setAmount('')
      onChanged()
      return
    }
    setSending(true)
    try {
      await placeBid(lot.id, value)
      setAmount('')
      onChanged()
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Не удалось сделать ставку',
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <Card className={styles.card}>
      <div className={styles.top}>
        <Badge tone={closed ? 'muted' : 'solid'}>
          {closed ? 'Торги закончены' : 'Идут торги'}
        </Badge>
        {!closed && !localLot && (
          <span className="muted">{timeLeft(lot.endsAt)}</span>
        )}
        {localLot && <span className="muted">мест: {localLot.slots}</span>}
      </div>
      <h2 className={styles.title}>{lot.title}</h2>
      <div className="muted">
        {localLot && lot.currentBid === 0 ? 'Стартовая цена' : 'Текущая ставка'}
      </div>
      <div className={styles.bid}>
        {formatMoney(
          localLot && lot.currentBid === 0
            ? localLot.startPrice
            : lot.currentBid,
        )}
      </div>
      {!localLot && <div className="muted">до {formatDate(lot.endsAt)}</div>}

      <form className={styles.form} onSubmit={submit}>
        <Input
          aria-label="Ваша ставка"
          placeholder={localLot ? `От ${min}` : `Больше ${lot.currentBid}`}
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          disabled={closed || sending}
          error={error}
        />
        <Button type="submit" disabled={closed || sending}>
          {sending ? 'Отправляем…' : 'Сделать ставку'}
        </Button>
      </form>

      <button className={styles.toggle} onClick={() => setShowBids((v) => !v)}>
        {showBids ? 'Скрыть историю' : `История ставок (${lot.bids.length})`}
      </button>
      {showBids && (
        <ul className={styles.history}>
          {lot.bids.length === 0 && <li className="muted">Ставок пока нет</li>}
          {[...lot.bids].reverse().map((b, i) => (
            <li key={i}>
              <span>
                <b>{formatMoney(b.amount)}</b> · {b.userId}
              </span>
              <span className="muted">{formatDate(b.createdAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

// Схема «Аукцион»: публикация слотов → участие → итоги → сгорание 50% баллов
const STAGES = [
  'Публикация слотов',
  'Торги',
  'Подведение итогов',
  'Сгорание 50% баллов',
]

function AdminPanel() {
  const app = useApp()
  const [title, setTitle] = useState('')
  const [cost, setCost] = useState('')
  const [slots, setSlots] = useState('1')
  const [interested, setInterested] = useState('0')
  const [error, setError] = useState<string>()
  const preview = startPrice(
    Number(cost) || 0,
    Number(slots) || 1,
    Number(interested) || 0,
  )

  function create(e: FormEvent) {
    e.preventDefault()
    const c = Math.floor(Number(cost))
    const n = Math.floor(Number(slots))
    if (!title.trim()) return setError('Введите название привилегии')
    if (!c || c <= 0) return setError('Себестоимость — число больше нуля')
    if (!n || n < 1) return setError('Слотов должно быть не меньше 1')
    setError(undefined)
    app.addLot({
      title: title.trim(),
      slots: n,
      startPrice: startPrice(c, n, Math.floor(Number(interested)) || 0),
      endsAt: '',
    })
    setTitle('')
    setCost('')
  }

  return (
    <Card style={{ marginBottom: 24 }}>
      <h2>Настройка аукциона (админ)</h2>
      <form className={extra.form} onSubmit={create}>
        <Input
          label="Привилегия"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <div className={extra.formGrid}>
          <Input
            label="Себестоимость"
            inputMode="numeric"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
          />
          <Input
            label="Слотов"
            inputMode="numeric"
            value={slots}
            onChange={(e) => setSlots(e.target.value)}
          />
          <Input
            label="Желающих"
            inputMode="numeric"
            value={interested}
            onChange={(e) => setInterested(e.target.value)}
          />
        </div>
        <p className="muted" style={{ margin: 0 }}>
          Начальная сумма = Себестоимость × Спрос × Редкость:{' '}
          <b>{formatMoney(preview)}</b>
        </p>
        {error && <p className={extra.error}>{error}</p>}
        <Button type="submit">Добавить слот</Button>
      </form>
      <div className={extra.row} style={{ marginTop: 16 }}>
        <Button
          variant="secondary"
          disabled={app.auctionPublished || app.localLots.length === 0}
          onClick={app.publishAuction}
        >
          {app.auctionPublished
            ? 'Слоты опубликованы'
            : 'Опубликовать слоты участникам'}
        </Button>
        <span className="muted">
          Сгорание 50%: {app.rules.burnOff ? 'отключено' : 'включено'}
        </span>
      </div>
    </Card>
  )
}

export default function AuctionPage() {
  const lots = useFetch(getLots)
  const bal = useBalance()
  const app = useApp()
  const { group, auctionPublished, localLots, auctionBurned } = app
  const isAdmin = group?.isAdmin ?? false
  const serverList = lots.data ?? []
  const shownLocal = auctionPublished || isAdmin ? localLots : []
  const hasAny = serverList.length > 0 || shownLocal.length > 0
  const allClosed =
    hasAny &&
    serverList.every((l) => isPast(l.endsAt)) &&
    shownLocal.every((l) => l.closed)
  const stage = auctionBurned
    ? 3
    : !hasAny || (!auctionPublished && serverList.length === 0)
      ? 0
      : allClosed
        ? 2
        : 1

  function refresh() {
    lots.reload()
    bal.reload()
  }

  return (
    <>
      <div className={styles.head}>
        <div>
          <h1>Аукцион</h1>
          <p className="page-lead">
            Делайте ставки на привилегии. Побеждает самая высокая.
          </p>
        </div>
        {bal.balance !== undefined && (
          <div className={styles.balance}>
            <span className="muted">Ваш баланс</span>
            <b>{formatMoney(bal.balance)}</b>
          </div>
        )}
      </div>

      <ol className={styles.stages}>
        {STAGES.map((title, i) => (
          <li
            key={title}
            className={
              i === stage ? styles.stageNow : i < stage ? styles.stageDone : ''
            }
          >
            <span>{i + 1}</span>
            {title}
          </li>
        ))}
      </ol>
      <p className={`muted ${styles.burn}`}>
        {app.rules.burnOff
          ? 'Сгорание баллов отключено: после аукциона все баллы остаются.'
          : 'После подведения итогов 50% неистраченных баллов сгорают — тратьте их с умом.'}
      </p>

      {isAdmin && <AdminPanel />}
      {isAdmin && localLots.length > 0 && !auctionBurned && (
        <Button
          style={{ marginBottom: 16 }}
          variant="secondary"
          onClick={() => app.finishAuction(bal.balance ?? 0)}
        >
          Подвести итоги аукциона
        </Button>
      )}

      <StateView
        loading={lots.loading && !shownLocal.length}
        error={shownLocal.length ? undefined : lots.error}
        onRetry={lots.reload}
      >
        {!hasAny ||
        (!isAdmin && !auctionPublished && serverList.length === 0) ? (
          <Card>
            <h2>Ожидание</h2>
            <p className="muted">
              Админ ещё не опубликовал слоты аукциона. Загляните позже.
            </p>
          </Card>
        ) : (
          <div className="grid">
            {serverList.map((lot) => (
              <LotCard key={lot.id} lot={lot} onChanged={refresh} />
            ))}
            {shownLocal.map((lot) => (
              <LotCard
                key={lot.id}
                lot={lot}
                local
                balance={bal.balance}
                onChanged={refresh}
              />
            ))}
          </div>
        )}
      </StateView>
    </>
  )
}
