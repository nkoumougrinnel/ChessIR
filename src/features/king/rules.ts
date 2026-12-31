/**
 * Le Roi descend (29–31) vu par l'écran : l'état de chaque combat, le score, les soirs.
 * Fonctions pures, testées dans tests/king.test.ts. Le serveur décide de tout.
 */
export interface KingBout {
  match_id: string
  place: number
  starts_at: string
  launched_at: string | null
}
interface BoutMatch {
  status: string
  result: string | null
}

export type BoutState = 'beaten' | 'held' | 'live' | 'later'

/** Battu (l'Ombre a gagné), tenu (le Roi a gagné ou nulle), en cours (lancé), ou à venir. */
export function boutState(b: KingBout, m: BoutMatch | undefined): BoutState {
  if (m?.status === 'validated' && m.result) return m.result === 'white_win' ? 'beaten' : 'held'
  return b.launched_at ? 'live' : 'later'
}

/** « 8 – 2 » : combats gagnés par le Roi (nulles comprises), puis par les Ombres. */
export function kingScore(states: BoutState[]): { king: number; shadows: number } {
  return { king: states.filter((s) => s === 'held').length, shadows: states.filter((s) => s === 'beaten').length }
}

/** « 22 h », « 22 h 15 » : l'heure d'un combat dans le fuseau du championnat. */
export function boutTime(startsAt: string, timeZone: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('fr-FR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).formatToParts(new Date(startsAt)).map((x) => [x.type, x.value]),
  )
  return `${Number(p.hour)} h${p.minute === '00' ? '' : ` ${p.minute}`}`
}

/** Le combat à lancer ensuite : le premier, de la 12e vers la 1re, qui n'est pas lancé. */
export const nextBout = <T extends KingBout>(bouts: T[]): T | null => [...bouts].sort((a, b) => b.place - a.place).find((b) => !b.launched_at) ?? null

/** Tous les combats sont réglés : le podium peut venir. */
export const allSettled = (states: BoutState[]) => states.length > 0 && states.every((s) => s === 'beaten' || s === 'held')
