/** Le duel pour un masque vu par l'écran : est-ce un duel, et quelle place est en jeu. */
import type { Match } from '../../lib/types'

export const isDuel = (m: Pick<Match, 'stage'>) => m.stage === 'duel'

/**
 * La place en jeu : celle de l'Ombre défiée (les Noirs) tant que le défiant
 * n'a pas gagné ; après sa victoire, les places sont échangées et c'est lui
 * (les Blancs) qui la tient.
 */
export function duelStake(m: Pick<Match, 'status' | 'result' | 'white_id' | 'black_id'>, placeOf: (participantId: string) => number | null): number | null {
  const attackerWon = m.status === 'validated' && m.result === 'white_win'
  return placeOf(attackerWon ? m.white_id : m.black_id)
}

/** Mes défenses réussies : les duels où j'étais l'Ombre défiée (les Noirs) et où j'ai gardé mon masque. */
export function defensesOf(matches: Array<Pick<Match, 'stage' | 'black_id' | 'status' | 'result'>>, participantId: string | null | undefined): number {
  return matches.filter((m) => isDuel(m) && m.black_id === participantId && m.status === 'validated' && (m.result === 'black_win' || m.result === 'draw')).length
}

export type MaskMoment = 'won' | 'lost' | 'kept'

/** Après un duel validé : le défiant gagne un masque, l'Ombre défiée perd ou garde le sien. */
export function maskMoment(m: Pick<Match, 'stage' | 'status' | 'result'>, color: 'white' | 'black'): MaskMoment | null {
  if (!isDuel(m) || m.status !== 'validated' || !m.result) return null
  if (color === 'white') return m.result === 'white_win' ? 'won' : null
  return m.result === 'white_win' ? 'lost' : 'kept'
}
