/** « Moi » : le titre de la courbe des places. */
import { ordinal } from '../standings/rules'

/** « place » est féminin : « la 1re place ». */
const placeOrdinal = (n: number) => (n === 1 ? '1re' : `${n}e`)

/** « De la 13e à la 3e place », « Toujours 3e », ou rien s'il n'y a qu'une semaine. */
export function rankJourney(ranks: number[]): string | null {
  if (ranks.length < 2) return null
  const first = ranks[0]
  const last = ranks[ranks.length - 1]
  if (first === last) return `Toujours ${ordinal(last)}`
  return `De la ${placeOrdinal(first)} à la ${placeOrdinal(last)} place`
}
