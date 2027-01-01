/**
 * L'heure de référence est celle de Yaoundé, quel que soit le réglage du téléphone.
 * Une soirée déborde après minuit : jusqu'à 4 h, on est encore « la veille au soir ».
 */
export const TIMEZONE = 'Africa/Douala'
export const GAME_START = 22 * 60 // 22 h, en minutes depuis minuit
export const GAME_DEADLINE = 22 * 60 + 45 // 22 h 45 : après, l'organisateur décide
const NIGHT_END = 4 * 60
const DAY_MINUTES = 24 * 60

const parts = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

/** Date du soir (AAAA-MM-JJ) et minutes depuis minuit ce soir-là (au-delà de 1440 après minuit). */
export function eveningClock(now: Date): { date: string; minutes: number } {
  const p = Object.fromEntries(parts.formatToParts(now).map((x) => [x.type, x.value]))
  const date = `${p.year}-${p.month}-${p.day}`
  const minutes = Number(p.hour) * 60 + Number(p.minute)
  if (minutes >= NIGHT_END) return { date, minutes }
  const prev = new Date(`${date}T12:00:00Z`)
  prev.setUTCDate(prev.getUTCDate() - 1)
  return { date: prev.toISOString().slice(0, 10), minutes: minutes + DAY_MINUTES }
}

/** Minutes avant la limite du soir (pour « 41 min pour commencer »). */
export const minutesToDeadline = (minutes: number, deadline = GAME_DEADLINE) => Math.max(0, deadline - minutes)

/** 1320 → « 22 h », 1365 → « 22 h 45 » (minutes depuis minuit). */
export function hourLabel(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`
}

/** L'heure d'un soir : celle de son tirage, 22 h et 22 h 45 par défaut. */
export interface Hours {
  start: number
  deadline: number
}
export const DEFAULT_HOURS: Hours = { start: GAME_START, deadline: GAME_DEADLINE }
/** « 21:30 » → 1290 ; un réglage absent ou mal formé donne l'heure par défaut. */
export const parseHour = (s: string | null | undefined): number | null => {
  const m = /^(\d{2}):(\d{2})$/.exec(s ?? '')
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}
export const hoursFromSettings = (settings: Record<string, string | null>): Hours => ({
  start: parseHour(settings.match_start) ?? GAME_START,
  deadline: parseHour(settings.match_deadline) ?? GAME_DEADLINE,
})
export const hoursOf = (round: { start_minutes?: number; deadline_minutes?: number } | null | undefined): Hours =>
  round?.start_minutes != null && round.deadline_minutes != null ? { start: round.start_minutes, deadline: round.deadline_minutes } : DEFAULT_HOURS

/** 1290 → « 21:30 », la forme du réglage et des champs d'heure. */
export const toHHMM = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
/** La limite vient après l'heure du match, au plus 3 heures après (même règle que le serveur). */
export const MAX_WINDOW = 180
export const validHours = (start: number | null, deadline: number | null) =>
  start != null && deadline != null && deadline > start && deadline <= start + MAX_WINDOW
