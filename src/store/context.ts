import { createContext, useContext } from 'react'
import type { Lot, Task, TaskStatus } from '../types'

// Данные, которых пока нет на сервере (вход, группы, магазин, помощь, проверка).
// Хранятся в браузере. Когда API их добавит, эти места заменим запросами.

export interface Session {
  name: string
  email: string
}

export interface Group {
  id: string
  name: string
  code: string
  members: number
  isAdmin: boolean
}

// Настройки группы из блок-схем: «отключен штраф», «отключено сгорание»
export interface GroupRules {
  penaltyOff: boolean
  burnOff: boolean
}

export type TaskFlag = 'help' | 'hot'
export type LocalStatus = Extract<TaskStatus, 'in_progress' | 'done'> | 'review'

// Товар фиксированного магазина
export interface ShopItem {
  id: string
  title: string
  price: number
  // сколько раз один участник может купить товар (0 — без ограничений)
  limit: number
  published: boolean
}

export interface JournalEntry {
  id: string
  at: string
  text: string
  delta: number
}

// Запрос помощи (схемы «Кнопка Помощь» и «Отклик помощника»)
export interface HelpRequest {
  id: string
  taskId?: string
  title: string
  owner: string
  reward: number
  helpers: string[]
  status: 'open' | 'working' | 'review' | 'done'
  demo?: boolean
}

export interface TaskComment {
  id: string
  author: string
  text: string
  at: string
}

export const HELP_SLOTS = 2
// «помогал этому человеку в течение двух последних дней»
export const HELP_COOLDOWN_MS = 2 * 24 * 3600 * 1000

// Локальный слот аукциона (создаёт админ)
export interface LocalLot extends Lot {
  slots: number
  startPrice: number
  closed: boolean
}

export interface AppState {
  session?: Session
  group?: Group
  rules: GroupRules
  // участники группы (приглашённые)
  members: string[]
  // задачи, созданные админом в браузере
  localTasks: Task[]
  assignees: Record<string, string>
  // задачи, которые взял текущий пользователь
  myTasks: Record<string, LocalStatus>
  // неудачные попытки сдачи по задачам
  attempts: Record<string, number>
  startedAt: Record<string, string>
  // отметки в ленте: «нужна помощь» / «горящая задача»
  flags: Record<string, TaskFlag>
  // причины форс-мажора, отправленные админу
  forceMajeure: Record<string, string>
  comments: Record<string, TaskComment[]>
  helpRequests: HelpRequest[]
  // кому и когда помогал текущий пользователь: имя владельца → ISO-дата
  helpedAt: Record<string, string>
  shop: ShopItem[]
  purchases: Record<string, number>
  journal: JournalEntry[]
  // изменение баланса на стороне сайта (покупки, награды, сгорание)
  pointsDelta: number
  auctionPublished: boolean
  localLots: LocalLot[]
  auctionBurned: boolean
}

export interface AppActions {
  login: (s: Session) => void
  logout: () => void
  setGroup: (g: Group | undefined) => void
  setRules: (r: Partial<GroupRules>) => void
  addMember: (name: string) => void
  createTask: (t: Task, assignee?: string) => void
  addComment: (taskId: string, text: string) => void
  takeTask: (id: string) => void
  submitTask: (id: string) => void
  askHelp: (task: { id: string; title: string }, reward: number) => void
  sendForceMajeure: (id: string, reason: string) => void
  // действия админа
  acceptTask: (id: string, reward: number, title: string) => void
  rejectTask: (id: string) => void
  resolveForceMajeure: (id: string, approved: boolean) => void
  // помощь
  joinHelp: (requestId: string) => void
  submitHelp: (requestId: string) => void
  acceptHelp: (requestId: string) => void
  rejectHelp: (requestId: string) => void
  // магазин
  addShopItem: (item: Omit<ShopItem, 'id' | 'published'>) => void
  publishShopItem: (id: string) => void
  buyItem: (id: string) => void
  // аукцион
  addLot: (lot: Omit<LocalLot, 'id' | 'bids' | 'currentBid' | 'closed'>) => void
  publishAuction: () => void
  placeLocalBid: (lotId: string, amount: number) => void
  finishAuction: (balance: number) => void
}

export const AppContext = createContext<(AppState & AppActions) | null>(null)

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp должен использоваться внутри AppProvider')
  return ctx
}
