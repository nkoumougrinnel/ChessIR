/**
 * Échanger un joueur dans le tirage pas encore publié (maquette EchangerJoueur).
 * `out` quitte son match et prend la place de `inn`, qui prend la sienne :
 * les deux matchs s'échangent, les couleurs restent à leur place. Le joueur
 * sans adversaire peut aussi être échangé. Fonction pure.
 */
import type { RoundDraw } from '../../lib/pairing'

const replace = (id: string, from: string, to: string) => (id === from ? to : id === to ? from : id)

export function swapInRound(round: RoundDraw, out: string, inn: string): RoundDraw {
  if (out === inn) return round
  const inRound = (id: string) => round.bye === id || round.pairings.some((p) => p.white === id || p.black === id)
  if (!inRound(out) || !inRound(inn)) return round
  const sameMatch = round.pairings.some((p) => (p.white === out && p.black === inn) || (p.white === inn && p.black === out))
  if (sameMatch) return round
  return {
    ...round,
    pairings: round.pairings.map((p) => ({ white: replace(p.white, out, inn), black: replace(p.black, out, inn) })),
    bye: round.bye === null ? null : replace(round.bye, out, inn),
  }
}

export interface Swap {
  round: number
  out: string
  inn: string
}

/** Les échanges faits à la main, appliqués dans l'ordre sur les soirs du tirage. */
export function applySwaps(rounds: RoundDraw[], swaps: Swap[]): RoundDraw[] {
  return rounds.map((r) => swaps.filter((s) => s.round === r.round).reduce((acc, s) => swapInRound(acc, s.out, s.inn), r))
}

/** Les paires du tirage qui se sont déjà rencontrées (après un échange, la liste du moteur ne suffit plus). */
export function rematches(rounds: RoundDraw[], games: Array<{ white: string; black: string }>): Array<{ a: string; b: string; round: number }> {
  const met = new Set(games.flatMap((g) => [`${g.white}|${g.black}`, `${g.black}|${g.white}`]))
  return rounds.flatMap((r) => r.pairings.filter((p) => met.has(`${p.white}|${p.black}`)).map((p) => ({ a: p.white, b: p.black, round: r.round })))
}
