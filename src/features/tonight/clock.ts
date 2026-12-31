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

/** Minutes avant la limite de 22 h 45 (pour « 41 min pour commencer »). */
export const minutesToDeadline = (minutes: number) => Math.max(0, GAME_DEADLINE - minutes)
