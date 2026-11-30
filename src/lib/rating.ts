/**
 * Note Chess IR : même calcul que le déclencheur SQL `apply_rating_change` (Elo, K = 32).
 * Sert à afficher l'enjeu d'un match avant de le jouer.
 */
export const K_FACTOR = 32

export function expectedScore(mine: number, theirs: number): number {
  return 1 / (1 + Math.pow(10, (theirs - mine) / 400))
}

/** Variation de ma note selon l'issue (arrondie comme Postgres : demi vers l'extérieur). */
export function ratingStakes(mine: number, theirs: number) {
  const e = expectedScore(mine, theirs)
  const r = (x: number) => Math.sign(x) * Math.round(Math.abs(x))
  return { win: r(K_FACTOR * (1 - e)), draw: r(K_FACTOR * (0.5 - e)), loss: r(K_FACTOR * (0 - e)) }
}

export const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '±0')
