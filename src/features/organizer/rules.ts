/**
 * L'organisateur : où en est chaque match, et les textes des écrans Matchs,
 * Arbitrage et « À régler ». Le serveur décide ; ici, seulement l'affichage.
 */
import type { Match, MatchResult } from '../../lib/types'
import { GAME_DEADLINE } from '../tonight/clock'

export type MatchState = 'not-started' | 'late' | 'live' | 'to-confirm' | 'disputed' | 'done' | 'unplayed'

/** Où en est un match : la date et l'heure du soir (Yaoundé) décident s'il est en retard. */
export function matchState(
  m: Pick<Match, 'status'>,
  playDate: string,
  live: boolean,
  clock: { date: string; minutes: number },
  deadline = GAME_DEADLINE,
): MatchState {
  if (m.status === 'validated') return 'done'
  if (m.status === 'unplayed') return 'unplayed'
  if (m.status === 'pending') return 'to-confirm'
  if (m.status === 'disputed') return 'disputed'
  if (live) return 'live'
  const past = playDate < clock.date || (playDate === clock.date && clock.minutes > deadline)
  return past ? 'late' : 'not-started'
}

/** Les matchs que l'organisateur doit régler : limite passée sans résultat, ou contestés. */
export const needsDecision = (s: MatchState) => s === 'late' || s === 'disputed'

const LABEL: Record<Exclude<MatchState, 'done'>, string> = {
  'not-started': 'Pas lancé',
  late: 'Limite passée',
  live: 'En direct',
  'to-confirm': 'À confirmer',
  disputed: 'Contesté',
  unplayed: 'Non joué',
}

/** « 1 – 0 », « ½ – ½ ». */
export const scoreText = (r: MatchResult) => (r === 'white_win' ? '1 – 0' : r === 'black_win' ? '0 – 1' : '½ – ½')

/** Le texte à droite d'un match, et s'il demande l'attention (doré). */
export function stateLabel(s: MatchState, result: MatchResult | null): { text: string; alert: boolean } {
  if (s === 'done') return { text: result ? scoreText(result) : '—', alert: false }
  return { text: LABEL[s], alert: s === 'not-started' || s === 'late' || s === 'to-confirm' || s === 'disputed' }
}

const DAY = 86_400_000
const weekday = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', timeZone: 'UTC' })
const dayNum = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', timeZone: 'UTC' })
const noon = (date: string) => new Date(`${date}T12:00:00Z`)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** « Vendredi » : le lendemain d'un soir de match, pour « Reporter à vendredi ». */
export const nextDayName = (date: string) => cap(weekday.format(new Date(noon(date).getTime() + DAY)))

/** « Mardi 12 ». */
export const dayLabel = (date: string) => cap(dayNum.format(noon(date)))

export type Decision = 'white_win' | 'black_win' | 'draw' | 'postpone' | 'white_forfeit' | 'black_forfeit' | 'double_forfeit' | 'reset'

/** Les huit décisions de l'écran Arbitrage, dans l'ordre de la maquette. */
export function decisions(white: string, black: string, playDate: string): Array<{ value: Decision; label: string }> {
  return [
    { value: 'white_win', label: `${white} gagne` },
    { value: 'black_win', label: `${black} gagne` },
    { value: 'draw', label: 'Nulle' },
    { value: 'postpone', label: `Reporter à ${nextDayName(playDate).toLowerCase()}` },
    { value: 'white_forfeit', label: `Forfait de ${white}` },
    { value: 'black_forfeit', label: `Forfait de ${black}` },
    { value: 'double_forfeit', label: 'Double forfait' },
    { value: 'reset', label: 'Remettre à jouer' },
  ]
}

/** Ce que chaque décision demande au serveur. Un forfait donne la victoire à l'autre. */
export function decisionAction(d: Decision): { kind: 'set'; result: MatchResult } | { kind: 'unplayed' | 'reset' | 'postpone' } {
  switch (d) {
    case 'white_win':
    case 'black_forfeit':
      return { kind: 'set', result: 'white_win' }
    case 'black_win':
    case 'white_forfeit':
      return { kind: 'set', result: 'black_win' }
    case 'draw':
      return { kind: 'set', result: 'draw' }
    case 'double_forfeit':
      return { kind: 'unplayed' }
    default:
      return { kind: d }
  }
}
