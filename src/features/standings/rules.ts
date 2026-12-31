/** Classement : règles d'affichage, pures et testées. Les points et les rangs viennent du serveur (vue `standings`). */
import type { MatchStatus, StandingRow } from '../../lib/types'

type Row = Pick<StandingRow, 'participant_id' | 'rank' | 'points' | 'display_name'>

/**
 * Ordre d'affichage : le rang du serveur (points, victoires, Buchholz), puis, à rang égal,
 * le mieux noté d'abord. C'est l'ordre du classement de décembre, inchangé.
 */
export function orderStandings<T extends Row>(rows: T[], ratingOf: (participantId: string) => number | null | undefined): T[] {
  return [...rows].sort((a, b) => a.rank - b.rank || (ratingOf(b.participant_id) ?? 0) - (ratingOf(a.participant_id) ?? 0))
}

/** « 1er », « 2e », « 13e ». */
export const ordinal = (n: number) => (n === 1 ? '1er' : `${n}e`)

/** « d'Ayano-ko », « de Sheitan » : l'élision devant une voyelle ou un h. */
export const ofName = (name: string) => (/^[aeiouyhàâäéèêëîïôöûü]/i.test(name) ? `d’${name}` : `de ${name}`)

export interface MyPlace {
  rank: number
  points: number
  /** Ce qui me sépare du joueur juste au-dessus. */
  line: string
}

/** Mon rang, mes points et l'écart avec le joueur au-dessus, sur des lignes déjà ordonnées. */
export function myPlace(ordered: Row[], myId: string | null | undefined): MyPlace | null {
  const i = ordered.findIndex((r) => r.participant_id === myId)
  if (i < 0) return null
  const mine = ordered[i]
  const above = ordered[i - 1]
  const below = ordered[i + 1]
  let line: string
  if (!above) {
    const lead = below ? mine.points - below.points : 0
    line = !below ? 'Seul en course' : lead > 0 ? `${lead} point${lead > 1 ? 's' : ''} d’avance` : `À égalité avec ${below.display_name}`
  } else {
    const gap = above.points - mine.points
    line = gap > 0 ? `À ${gap} point${gap > 1 ? 's' : ''} ${ofName(above.display_name)}` : `À égalité avec ${above.display_name}`
  }
  return { rank: mine.rank, points: mine.points, line }
}

/** Avant le premier résultat validé, tout le monde serait premier : on montre un écran vide à la place. */
export const hasResults = (matches: Array<{ status: MatchStatus }>) => matches.some((m) => m.status === 'validated')

/** « 2 victoires, 1 nulle », « 1 nulle », « Aucun point » : le bilan d'une semaine, sans les défaites. */
export function recordLine(wins: number, draws: number): string {
  const parts = [wins > 0 && `${wins} victoire${wins > 1 ? 's' : ''}`, draws > 0 && `${draws} nulle${draws > 1 ? 's' : ''}`].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : 'Aucun point'
}

/** « Semaine du 10 », « Semaine du 1er » (date AAAA-MM-JJ du premier jour de la semaine). */
export function weekTitle(startDate: string): string {
  const day = Number(startDate.slice(8, 10))
  return `Semaine du ${day === 1 ? '1er' : day}`
}
