/** L'étiquette du résultat d'un match dans une liste (Mes matchs, Profil d'un joueur). */
import { outcomeFor } from '../../lib/format'
import type { ParticipantGame } from '../../lib/types'
import { TIMEZONE } from '../tonight/clock'

const PILL: Record<string, [string, string]> = {
  W: ['Victoire', 'bg-gold-400 text-night-950'],
  D: ['Nulle', 'bg-night-600 text-ink'],
  L: ['Défaite', 'border-2 border-night-400'],
  unplayed: ['Non joué', 'border-2 border-night-600 text-muted'],
  pending: ['En attente', 'border-2 border-night-600 text-muted'],
  disputed: ['Contesté', 'border-2 border-loss/60 text-loss'],
}

const DUEL_OUTCOME = { win: 'W', draw: 'D', loss: 'L' } as const

/** « Victoire », « Défaite »… et ses classes. */
export function pillOf(g: ParticipantGame): [string, string] {
  if (g.status === 'validated' && g.outcome) return PILL[g.outcome]
  // Un duel ne compte pas au classement : la vue ne donne pas son résultat, on le retrouve ici.
  if (g.status === 'validated' && g.result && g.stage === 'duel') return PILL[DUEL_OUTCOME[outcomeFor(g.result, g.color)]]
  if (g.status === 'scheduled') return PILL.unplayed
  return PILL[g.status] ?? PILL.pending
}

/** Le résultat vu par ce joueur : W, D, L, ou null s'il n'est pas validé. */
export function outcomeOf(g: ParticipantGame): 'W' | 'D' | 'L' | null {
  if (g.status !== 'validated') return null
  if (g.outcome) return g.outcome
  return g.result ? DUEL_OUTCOME[outcomeFor(g.result, g.color)] : null
}

const DAY = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, day: 'numeric', month: 'long' })
/** « 24 décembre ». */
export const dayMonth = (d: string) => DAY.format(new Date(`${d}T12:00:00+01:00`))

/** Les étapes de la phase finale de décembre, telles que la liste les nomme. */
const STAGE_LABEL: Partial<Record<NonNullable<ParticipantGame['stage']>, string>> = {
  barrage: 'barrage',
  qf: 'quart',
  sf: 'demi-finale',
  semi: 'demi-finale',
  tiebreak: 'départage',
  third: '3e place',
  final: 'finale',
}

/** « 24 décembre, demi-finale », ou la date seule hors phase finale. */
export function gameLine(g: Pick<ParticipantGame, 'play_date' | 'stage'>): string {
  const stage = g.stage ? STAGE_LABEL[g.stage] : undefined
  return stage ? `${dayMonth(g.play_date)}, ${stage}` : dayMonth(g.play_date)
}
