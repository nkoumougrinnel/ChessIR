/** Fiche d'un match : les lignes de comparaison, en fonctions pures. */
import { outcomeFor, type Outcome } from '../../lib/format'
import type { MatchResult } from '../../lib/types'

export interface PlayedMatch {
  white_id: string
  black_id: string
  status: string
  result: MatchResult | null
  play_date: string
}

const FORM_SIZE = 3

/** Les 3 derniers résultats validés d'un joueur, du plus ancien au plus récent. */
export function lastOutcomes(participantId: string, matches: PlayedMatch[], size = FORM_SIZE): Outcome[] {
  return matches
    .filter((m) => m.status === 'validated' && m.result && (m.white_id === participantId || m.black_id === participantId))
    .sort((a, b) => a.play_date.localeCompare(b.play_date))
    .slice(-size)
    .map((m) => outcomeFor(m.result!, m.white_id === participantId ? 'white' : 'black'))
}

/** La lettre de la pastille : V, N, D. */
export const OUTCOME_LETTER: Record<Outcome, string> = { win: 'V', draw: 'N', loss: 'D' }

/** « 1re Ombre », « 6e Ombre », ou « Éveillé ». */
export const shadowLabel = (place: number | null | undefined) =>
  place == null ? 'Éveillé' : `${place === 1 ? '1re' : `${place}e`} Ombre`

/** Score affiché en grand : « 1 » et « 0 », ou « ½ » des deux côtés. */
export function bigScore(result: MatchResult): [string, string] {
  if (result === 'draw') return ['½', '½']
  return result === 'white_win' ? ['1', '0'] : ['0', '1']
}
