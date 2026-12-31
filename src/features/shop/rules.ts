/** Le joker de report : peut-on l'utiliser maintenant ? (use_joker décide pour de bon.) */

/** Le joker se demande avant 18 h, le jour du match. */
export const JOKER_DEADLINE = 18 * 60

export type JokerState = 'available' | 'none' | 'used' | 'too-late' | 'not-today'

export function jokerState(joker: { used_at: string | null } | undefined, playDate: string, clock: { date: string; minutes: number }): JokerState {
  if (!joker) return 'none'
  if (joker.used_at) return 'used'
  if (playDate !== clock.date) return 'not-today'
  return clock.minutes < JOKER_DEADLINE ? 'available' : 'too-late'
}
