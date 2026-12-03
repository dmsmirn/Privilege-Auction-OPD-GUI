import { useState, type FormEvent } from 'react'
import { Badge, Button, Card, EmptyState, Input } from '../components/ui'
import { useBalance } from '../hooks/useBalance'
import { useApp } from '../store/context'
import { formatMoney } from '../utils/format'
import extra from './Extra.module.css'

// Схема «Фиксированный магазин»:
// участник — выбор товара → «Купить» → лимит? → хватает баллов? → списание + журнал;
// админ — создание и настройка товаров → публикация
export default function ShopPage() {
  const app = useApp()
  const { balance } = useBalance()
  const isAdmin = app.group?.isAdmin ?? false
  const [title, setTitle] = useState('')
  const [price, setPrice] = useState('')
  const [limit, setLimit] = useState('1')
  const [formError, setFormError] = useState<string>()
  const [messages, setMessages] = useState<Record<string, string>>({})

  function create(e: FormEvent) {
    e.preventDefault()
    const p = Math.floor(Number(price))
    const l = Math.floor(Number(limit))
    if (!title.trim()) return setFormError('Введите название товара')
    if (!p || p <= 0) return setFormError('Цена — целое число больше нуля')
    if (Number.isNaN(l) || l < 0) return setFormError('Лимит — число от 0')
    setFormError(undefined)
    app.addShopItem({ title: title.trim(), price: p, limit: l })
    setTitle('')
    setPrice('')
  }

  function buy(id: string) {
    const item = app.shop.find((i) => i.id === id)
    if (!item) return
    const bought = app.purchases[id] ?? 0
    let msg = ''
    if (item.limit > 0 && bought >= item.limit) {
      msg = 'Отказано в покупке: вы исчерпали лимит на этот товар.'
    } else if (balance === undefined || balance < item.price) {
      msg = 'Не хватает баллов.'
    } else {
      app.buyItem(id)
      msg = 'Куплено! Баллы списаны, операция записана в журнал.'
    }
    setMessages((m) => ({ ...m, [id]: msg }))
  }

  const visible = app.shop.filter((i) => i.published || isAdmin)

  return (
    <>
      <div className={extra.between}>
        <div>
          <h1>Магазин</h1>
          <p className="page-lead">
            Фиксированные цены: потратьте накопленные баллы на товары группы.
          </p>
        </div>
        <div className={extra.balance}>
          <span className="muted">Ваш баланс</span>
          <b>{balance === undefined ? '—' : formatMoney(balance)}</b>
        </div>
      </div>

      {isAdmin && (
        <Card>
          <h2>Создать товар</h2>
          <form className={extra.form} onSubmit={create}>
            <Input
              label="Название"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className={extra.formGrid}>
              <Input
                label="Цена, баллов"
                inputMode="numeric"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
              <Input
                label="Лимит на человека (0 — без лимита)"
                inputMode="numeric"
                value={limit}
                onChange={(e) => setLimit(e.target.value)}
              />
            </div>
            {formError && <p className={extra.error}>{formError}</p>}
            <Button type="submit">Добавить</Button>
          </form>
        </Card>
      )}

      <h2 className={extra.section}>Товары</h2>
      {visible.length === 0 ? (
        <EmptyState icon="shop" title="Товаров пока нет">
          {isAdmin
            ? 'Создайте первый товар в форме выше и опубликуйте его.'
            : 'Админ ещё не опубликовал товары. Загляните позже.'}
        </EmptyState>
      ) : (
        <div className="grid">
          {visible.map((item) => {
            const bought = app.purchases[item.id] ?? 0
            return (
              <Card key={item.id} className={extra.stack}>
                <div className={extra.row}>
                  {!item.published && <Badge tone="muted">Черновик</Badge>}
                  {item.limit > 0 && (
                    <Badge tone="outline">
                      Куплено {bought} из {item.limit}
                    </Badge>
                  )}
                </div>
                <h2 style={{ margin: 0 }}>{item.title}</h2>
                <div className={extra.price}>{formatMoney(item.price)}</div>
                {item.published ? (
                  !isAdmin && (
                    <Button onClick={() => buy(item.id)}>Купить</Button>
                  )
                ) : (
                  <Button
                    variant="secondary"
                    onClick={() => app.publishShopItem(item.id)}
                  >
                    Опубликовать
                  </Button>
                )}
                {messages[item.id] && (
                  <p className="muted" style={{ margin: 0 }}>
                    {messages[item.id]}
                  </p>
                )}
              </Card>
            )
          })}
        </div>
      )}

      {app.journal.length > 0 && (
        <>
          <h2 className={extra.section}>Журнал операций</h2>
          <Card>
            <ul className={extra.journal}>
              {app.journal.slice(0, 10).map((j) => (
                <li key={j.id}>
                  <span>{j.text}</span>
                  <b>
                    {j.delta > 0 ? '+' : ''}
                    {j.delta}
                  </b>
                </li>
              ))}
            </ul>
          </Card>
        </>
      )}
    </>
  )
}
