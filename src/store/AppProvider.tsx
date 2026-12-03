import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AppContext,
  HELP_SLOTS,
  type AppActions,
  type AppState,
  type HelpRequest,
} from './context'

const KEY = 'stata-app-state-v2'

// Примеры запросов помощи от других участников — чтобы лента не была пустой
const DEMO_HELP: HelpRequest[] = [
  {
    id: 'demo-help-1',
    title: 'Помочь с отчётом по практике',
    owner: 'Анна',
    reward: 60,
    helpers: [],
    status: 'open',
    demo: true,
  },
  {
    id: 'demo-help-2',
    title: 'Разобраться с багом в вёрстке',
    owner: 'Игорь',
    reward: 40,
    helpers: ['Мария'],
    status: 'open',
    demo: true,
  },
]

const EMPTY: AppState = {
  rules: { penaltyOff: false, burnOff: false },
  members: [],
  localTasks: [],
  assignees: {},
  myTasks: {},
  attempts: {},
  startedAt: {},
  flags: {},
  forceMajeure: {},
  comments: {},
  helpRequests: DEMO_HELP,
  helpedAt: {},
  shop: [],
  purchases: {},
  journal: [],
  pointsDelta: 0,
  auctionPublished: false,
  localLots: [],
  auctionBurned: false,
}

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<AppState>) } : EMPTY
  } catch {
    return EMPTY
  }
}

let counter = 0
const uid = (p: string) => `${p}-${Date.now().toString(36)}${counter++}`

function withLog(s: AppState, text: string, delta: number): AppState {
  return {
    ...s,
    pointsDelta: s.pointsDelta + delta,
    journal: [
      { id: uid('j'), at: new Date().toISOString(), text, delta },
      ...s.journal,
    ].slice(0, 100),
  }
}

function patchHelp(
  s: AppState,
  id: string,
  fn: (r: HelpRequest) => HelpRequest,
): AppState {
  return {
    ...s,
    helpRequests: s.helpRequests.map((r) => (r.id === id ? fn(r) : r)),
  }
}

export default function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AppState>(load)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      // хранилище недоступно (приватный режим) — работаем без сохранения
    }
  }, [state])

  const actions = useMemo<AppActions>(
    () => ({
      login: (session) => setState((s) => ({ ...s, session })),
      logout: () => setState(EMPTY),
      setGroup: (group) => setState((s) => ({ ...s, group })),
      setRules: (r) => setState((s) => ({ ...s, rules: { ...s.rules, ...r } })),
      addMember: (name) =>
        setState((s) =>
          s.members.includes(name) || !name
            ? s
            : { ...s, members: [...s.members, name] },
        ),
      createTask: (t, assignee) =>
        setState((s) => ({
          ...s,
          localTasks: [t, ...s.localTasks],
          assignees: assignee
            ? { ...s.assignees, [t.id]: assignee }
            : s.assignees,
        })),
      addComment: (taskId, text) =>
        setState((s) => ({
          ...s,
          comments: {
            ...s.comments,
            [taskId]: [
              ...(s.comments[taskId] ?? []),
              {
                id: uid('c'),
                author: s.session?.name ?? 'Я',
                text,
                at: new Date().toISOString(),
              },
            ],
          },
        })),
      takeTask: (id) =>
        setState((s) => ({
          ...s,
          myTasks: { ...s.myTasks, [id]: 'in_progress' },
          startedAt: { ...s.startedAt, [id]: new Date().toISOString() },
        })),
      submitTask: (id) =>
        setState((s) => ({ ...s, myTasks: { ...s.myTasks, [id]: 'review' } })),
      // Схема «Кнопка Помощь»: награда назначается из счёта нуждающегося,
      // если сумма есть на счёте — задача попадает в публичную ленту
      askHelp: (task, reward) =>
        setState((s) => {
          if (s.helpRequests.some((r) => r.taskId === task.id)) return s
          const req: HelpRequest = {
            id: uid('help'),
            taskId: task.id,
            title: task.title,
            owner: s.session?.name ?? 'Я',
            reward,
            helpers: [],
            status: 'open',
          }
          return {
            ...s,
            helpRequests: [req, ...s.helpRequests],
            flags: { ...s.flags, [task.id]: 'help' },
          }
        }),
      sendForceMajeure: (id, reason) =>
        setState((s) => ({
          ...s,
          forceMajeure: { ...s.forceMajeure, [id]: reason },
        })),
      acceptTask: (id, reward, title) =>
        setState((s) =>
          withLog(
            { ...s, myTasks: { ...s.myTasks, [id]: 'done' } },
            `Задача «${title}» принята`,
            reward,
          ),
        ),
      // «Выполнена корректно?» — нет: переделывать, считаем неудачную попытку
      rejectTask: (id) =>
        setState((s) => ({
          ...s,
          myTasks: { ...s.myTasks, [id]: 'in_progress' },
          attempts: { ...s.attempts, [id]: (s.attempts[id] ?? 0) + 1 },
        })),
      resolveForceMajeure: (id, approved) =>
        setState((s) => {
          const forceMajeure = { ...s.forceMajeure }
          delete forceMajeure[id]
          if (!approved) return { ...s, forceMajeure }
          const myTasks = { ...s.myTasks }
          delete myTasks[id]
          return {
            ...s,
            forceMajeure,
            myTasks,
            flags: { ...s.flags, [id]: 'hot' },
          }
        }),

      joinHelp: (requestId) =>
        setState((s) => {
          const me = s.session?.name ?? 'Я'
          return patchHelp(s, requestId, (r) => {
            const helpers = [...r.helpers, me]
            return {
              ...r,
              helpers,
              status: helpers.length >= HELP_SLOTS ? 'working' : r.status,
            }
          })
        }),
      submitHelp: (requestId) =>
        setState((s) =>
          patchHelp(s, requestId, (r) => ({ ...r, status: 'review' })),
        ),
      rejectHelp: (requestId) =>
        setState((s) =>
          patchHelp(s, requestId, (r) => ({ ...r, status: 'working' })),
        ),
      // Схема «Отклик помощника»: начисление баллов → запись в журнал
      acceptHelp: (requestId) =>
        setState((s) => {
          const req = s.helpRequests.find((r) => r.id === requestId)
          if (!req) return s
          const me = s.session?.name ?? 'Я'
          const iHelped = req.helpers.includes(me)
          const iOwn = req.owner === me
          let next = patchHelp(s, requestId, (r) => ({ ...r, status: 'done' }))
          const share = Math.floor(req.reward / Math.max(1, req.helpers.length))
          if (iHelped) {
            next = withLog(next, `Помощь: «${req.title}» (${req.owner})`, share)
            next = {
              ...next,
              helpedAt: {
                ...next.helpedAt,
                [req.owner]: new Date().toISOString(),
              },
            }
          } else if (iOwn) {
            next = withLog(
              next,
              `Награда за помощь выплачена: «${req.title}»`,
              -req.reward,
            )
          }
          if (req.taskId) {
            const flags = { ...next.flags }
            delete flags[req.taskId]
            next = { ...next, flags }
          }
          return next
        }),

      addShopItem: (item) =>
        setState((s) => ({
          ...s,
          shop: [...s.shop, { ...item, id: uid('item'), published: false }],
        })),
      publishShopItem: (id) =>
        setState((s) => ({
          ...s,
          shop: s.shop.map((i) =>
            i.id === id ? { ...i, published: true } : i,
          ),
        })),
      // Схема «Фиксированный магазин»: списание → обновление счёта → журнал
      buyItem: (id) =>
        setState((s) => {
          const item = s.shop.find((i) => i.id === id)
          if (!item) return s
          const next = {
            ...s,
            purchases: { ...s.purchases, [id]: (s.purchases[id] ?? 0) + 1 },
          }
          return withLog(next, `Покупка: «${item.title}»`, -item.price)
        }),

      addLot: (lot) =>
        setState((s) => ({
          ...s,
          localLots: [
            ...s.localLots,
            { ...lot, id: uid('lot'), bids: [], currentBid: 0, closed: false },
          ],
        })),
      publishAuction: () => setState((s) => ({ ...s, auctionPublished: true })),
      placeLocalBid: (lotId, amount) =>
        setState((s) => {
          const lot = s.localLots.find((l) => l.id === lotId)
          if (!lot) return s
          const me = s.session?.name ?? 'Я'
          const prev =
            lot.bids.filter((b) => b.userId === me).at(-1)?.amount ?? 0
          // резерв: при повышении своей ставки списывается только разница
          const next = {
            ...s,
            localLots: s.localLots.map((l) =>
              l.id === lotId
                ? {
                    ...l,
                    currentBid: amount,
                    bids: [
                      ...l.bids,
                      {
                        userId: me,
                        amount,
                        createdAt: new Date().toISOString(),
                      },
                    ],
                  }
                : l,
            ),
          }
          return withLog(next, `Ставка на «${lot.title}»`, -(amount - prev))
        }),
      // Схема «Аукцион»: итоги → сгорание 50% (если не отключено)
      finishAuction: (balance) =>
        setState((s) => {
          const closed = {
            ...s,
            localLots: s.localLots.map((l) => ({ ...l, closed: true })),
            auctionBurned: true,
          }
          if (s.rules.burnOff || balance <= 0) return closed
          const burn = Math.floor(balance * 0.5)
          return withLog(closed, 'Сгорание 50% баллов после аукциона', -burn)
        }),
    }),
    [],
  )

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions])
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}
