/**
 * Note Chess IR : même calcul que le déclencheur SQL `apply_rating_change`
 * (Elo, K = 60 en semaine 1 du tournoi, K = 32 ensuite).
 * Sert à afficher l'enjeu d'un match avant de le jouer.
 */
export const K_FACTOR = 32
export const K_FIRST_WEEK = 60
export const kFor = (weekNumber: number | undefined) => (weekNumber === 1 ? K_FIRST_WEEK : K_FACTOR)

export function expectedScore(mine: number, theirs: number): number {
  return 1 / (1 + Math.pow(10, (theirs - mine) / 400))
}

/** Variation de ma note selon l'issue (arrondie comme Postgres : demi vers l'extérieur). */
export function ratingStakes(mine: number, theirs: number, k: number = K_FACTOR) {
  const e = expectedScore(mine, theirs)
  const r = (x: number) => Math.sign(x) * Math.round(Math.abs(x)) || 0
  return { win: r(k * (1 - e)), draw: r(k * (0.5 - e)), loss: r(k * (0 - e)) }
}

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '±0')
