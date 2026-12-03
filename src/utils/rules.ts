import type { Task } from '../types'
import { RANKS } from './format'
import { HELP_COOLDOWN_MS, type HelpRequest } from '../store/context'

export type Timing = 'early' | 'ontime' | 'late'

// Блок-схема «Контроль и оценка»: в срок / раньше / просрочил.
// Формулы — из docs/scoring.md библиотеки. Это оценка на стороне сайта,
// пока сервер не умеет принимать задачи.
export function calcReward(
  task: Pick<Task, 'basePrice' | 'rank' | 'k1' | 'k2' | 'k3'>,
  timing: Timing,
  overduePercent: number,
  penaltyOff: boolean,
): { reward: number; note: string } {
  const m = RANKS[task.rank]?.m ?? 1
  const k1 = timing === 'early' ? task.k1 : 1
  let reward = task.basePrice + m * k1 * task.k2 * task.k3
  let note =
    timing === 'early'
      ? 'Бонус по времени'
      : timing === 'ontime'
        ? 'В срок: без бонуса по времени'
        : 'Просрочено'
  if (timing === 'late') {
    if (penaltyOff) {
      note = 'Просрочено, но штраф отключён: без бонуса и штрафа'
    } else {
      const share = Math.min(0.9, Math.sqrt(Math.max(overduePercent, 0) / 100))
      reward -= task.basePrice * share
      note = `Штраф ${Math.round(share * 100)}% от базовой цены`
    }
  }
  return { reward: Math.max(0, Math.round(reward)), note }
}

// Схема «Помощь»: бытовая задача (ранг D) — кнопка заблокирована;
// иначе нужна 1-я неудачная попытка ИЛИ прошло 50% планового времени
export function helpAvailability(
  task: { rank: string; createdAt: string; deadline?: string },
  attempts: number,
  startedAt: string | undefined,
  now = Date.now(),
): { ok: boolean; reason: string } {
  if (task.rank === 'D') {
    return {
      ok: false,
      reason: 'Для бытовых задач (ранг D) помощь недоступна.',
    }
  }
  if (attempts >= 1) return { ok: true, reason: '' }
  if (task.deadline && startedAt) {
    const start = new Date(startedAt).getTime()
    const end = new Date(task.deadline).getTime()
    if (end > start && now - start >= (end - start) / 2) {
      return { ok: true, reason: '' }
    }
  }
  return {
    ok: false,
    reason:
      'Помощь откроется после первой неудачной сдачи или когда пройдёт 50% планового времени.',
  }
}

// Схема «Отклик помощника»
export function respondCheck(
  req: HelpRequest,
  me: string,
  helpedAt: Record<string, string>,
  slots: number,
  now = Date.now(),
): { ok: boolean; reason: string } {
  if (req.owner === me) return { ok: false, reason: 'Это ваша задача.' }
  if (req.helpers.includes(me))
    return { ok: false, reason: 'Вы уже помогаете.' }
  const last = helpedAt[req.owner]
  if (last && now - new Date(last).getTime() < HELP_COOLDOWN_MS) {
    return {
      ok: false,
      reason:
        'Задача недоступна: вы помогали этому человеку последние два дня.',
    }
  }
  if (req.helpers.length >= slots || req.status !== 'open') {
    return { ok: false, reason: 'Задача уже недоступна: свободных мест нет.' }
  }
  return { ok: true, reason: '' }
}

// Формула из docs/scoring.md: Начальная сумма = Себестоимость × Спрос × Редкость
export function startPrice(cost: number, slots: number, interested: number) {
  const s = Math.max(1, slots)
  const demand = Math.min(interested / s, 3) + 1
  const rarity = 1 + 1 / s
  return Math.round(cost * demand * rarity)
}
