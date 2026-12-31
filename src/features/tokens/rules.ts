/** Le carnet de jetons : comment en gagner, et l'historique jour par jour. Le serveur compte. */
import { TIMEZONE } from '../tonight/clock'

export interface TokenMove {
  id: number
  amount: number
  label: string
  created_at: string
}

/** Ce que rapporte un match (settle_match_tokens, migration 32). */
export const EARN = [
  { label: 'Jouer son match à l’heure', amount: 1 },
  { label: 'Gagner', amount: 2 },
  { label: '3 victoires de suite', amount: 3 },
] as const

/** « +3 », « −8 » (vrai signe moins). */
export const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)

export const tokensWord = (n: number) => (Math.abs(n) > 1 ? 'jetons' : 'jeton')

const dayKey = new Intl.DateTimeFormat('fr-CA', { timeZone: TIMEZONE })
const dayName = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric' })
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export interface TokenDay {
  key: string
  title: string
  total: number
  moves: TokenMove[]
}

/** Les mouvements groupés par jour (heure de Yaoundé), du plus récent au plus ancien. */
export function groupByDay(moves: TokenMove[]): TokenDay[] {
  const days = new Map<string, TokenDay>()
  for (const m of [...moves].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id)) {
    const at = new Date(m.created_at)
    const key = dayKey.format(at)
    const day = days.get(key) ?? { key, title: cap(dayName.format(at)), total: 0, moves: [] }
    day.total += m.amount
    day.moves.push(m)
    days.set(key, day)
  }
  return [...days.values()]
}
