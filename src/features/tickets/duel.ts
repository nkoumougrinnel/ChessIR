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
