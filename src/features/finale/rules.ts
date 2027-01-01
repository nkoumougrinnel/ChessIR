/**
 * La dernière semaine (25 au 28 janvier) : règles d'affichage, pures et testées
 * dans tests/finale.test.ts. Les points et les rangs viennent du serveur.
 */
import type { StandingRow } from '../../lib/types'
import { ordinal } from '../standings/rules'

/** Repères de la dernière semaine (cahier, lot 5) : deux matchs généraux pour tous, le mardi et le jeudi. */
export const FINAL_WEEK = {
  monday: '2027-01-25',
  generalDates: ['2027-01-26', '2027-01-28'],
  lastMatchDate: '2027-01-28',
} as const

/** Ce que rapporte une victoire au classement général. */
export const WIN_POINTS = 3
/** Les 3 premiers montent sur le podium. */
export const PODIUM_SIZE = 3
/** La Série : 5 victoires de suite au classement général (règle du serveur, migration 035). */
export const SERIES_TARGET = 5

const pts = (n: number) => `${n} point${n > 1 ? 's' : ''}`

/** Les matchs généraux de la semaine qui restent à jouer, ce soir compris. */
export const matchesLeft = (today: string) => FINAL_WEEK.generalDates.filter((d) => d >= today).length

type Row = Pick<StandingRow, 'participant_id' | 'rank' | 'points'>

/** « Tu es 6e, à 5 points du podium. », sur des lignes déjà ordonnées. */
export function podiumLine(ordered: Row[], myId: string): string | null {
  const mine = ordered.find((r) => r.participant_id === myId)
  if (!mine) return null
  const place = `Tu es ${ordinal(mine.rank)}`
  if (mine.rank <= PODIUM_SIZE) return `${place}, sur le podium.`
  const third = ordered[PODIUM_SIZE - 1]
  const gap = third ? third.points - mine.points : 0
  return gap > 0 ? `${place}, à ${pts(gap)} du podium.` : `${place}, à égalité avec le podium.`
}

/**
 * Le soir du dernier match : « Dernier match. Gagne et tu es 1er ».
 * On compte prudemment : un joueur à égalité après ma victoire reste devant moi.
 */
export function lastMatchLine(ordered: Row[], myId: string): string {
  const mine = ordered.find((r) => r.participant_id === myId)
  if (!mine) return 'Dernier match du mois'
  const after = mine.points + WIN_POINTS
  const place = 1 + ordered.filter((r) => r.participant_id !== myId && r.points >= after).length
  if (place < mine.rank) return `Dernier match. Gagne et tu es ${ordinal(place)}`
  if (place === 1) return 'Dernier match. Gagne et tu restes 1er'
  return 'Dernier match du mois'
}

/** « Plus que 2 matchs ce mois-ci », ou la ligne du dernier soir. */
export function finalGameDayLine(today: string, ordered: Row[], myId: string): string | null {
  if (today === FINAL_WEEK.lastMatchDate) return lastMatchLine(ordered, myId)
  const left = matchesLeft(today)
  if (!(FINAL_WEEK.generalDates as readonly string[]).includes(today) || left < 2) return null
  return `Plus que ${left} matchs ce mois-ci`
}

export interface GeneralGame {
  playDate: string
  validatedAt: string | null
  won: boolean
}

/** Mes matchs du classement général validés, du plus ancien au plus récent (même ordre que le serveur). */
export const chronological = (games: GeneralGame[]) =>
  [...games].sort((a, b) => a.playDate.localeCompare(b.playDate) || (a.validatedAt ?? '').localeCompare(b.validatedAt ?? ''))

/** Victoires de suite à la fin de la liste. */
export function currentStreak(games: GeneralGame[]): number {
  let n = 0
  for (const g of chronological(games).reverse()) {
    if (!g.won) break
    n++
  }
  return n
}

/** La plus longue suite de victoires : La Série est gagnée à 5. */
export function bestStreak(games: GeneralGame[]): number {
  let best = 0
  let run = 0
  for (const g of chronological(games)) {
    run = g.won ? run + 1 : 0
    best = Math.max(best, run)
  }
  return best
}

/** « Gagne tes 2 matchs » si La Série est encore possible avec les matchs qui restent, sinon null. */
export function seriesWithinReach(games: GeneralGame[], left: number): string | null {
  if (left === 0 || bestStreak(games) >= SERIES_TARGET) return null
  if (currentStreak(games) + left < SERIES_TARGET) return null
  return left === 1 ? 'Gagne ton dernier match' : `Gagne tes ${left} matchs`
}

/** « Tu as gagné 2 places cette semaine. » */
export function moveLine(previousRank: number | undefined, rank: number): string | null {
  if (previousRank === undefined) return null
  const diff = previousRank - rank
  const places = (n: number) => `${n} place${n > 1 ? 's' : ''}`
  if (diff > 0) return `Tu as gagné ${places(diff)} cette semaine.`
  if (diff < 0) return `Tu as perdu ${places(-diff)} cette semaine.`
  return 'Même place qu’en début de semaine.'
}
