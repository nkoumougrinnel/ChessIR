/**
 * DECEMBER CROWN — semaine de Noël « la Survie » (module pur, testé).
 *
 * Survie (lun. 21 → mer. 23) : 6 tours (rondes 1 à 6, deux par jour), 3 cœurs par joueur.
 *   Défaite −1 cœur · nulle et victoire : rien · exploit (battre un joueur noté au moins
 *   300 points de plus, notes figées au tirage) : +1 cœur, plafond 3 · 0 cœur : éliminé.
 * Répartition (mer. soir) : 8 Rois = 8 premiers du classement de la Survie (repêchage des
 *   derniers éliminés s'il reste moins de 8 survivants), tous les autres Challengers.
 * Élimination directe (jeu. 24 → ven. 25) : rondes 7 à 10 ; Course aux Couronnes : rondes 11 à 16.
 * Les cœurs sont calculés côté serveur (fonction SQL survival_table) ; ce module classe,
 * tire les tours et prépare la répartition.
 */
import { assignColors, createRng, pairKey, recordColors, shuffle, type ColorState, type Pairing } from './pairing'

export const START_HEARTS = 3
export const EXPLOIT_GAP = 300
export const SURVIVAL_ROUNDS = 6
export const KINGS = 8

/** Ligne de la fonction SQL survival_table. */
export interface SurvivalRow {
  participant_id: string
  hearts: number
  eliminated_round: number | null
  played: number
  wins: number
  draws: number
  losses: number
  exploits: number
  rating_gain: number
}

export interface RankedSurvivor extends SurvivalRow {
  rating: number
  rank: number
  alive: boolean
}

/**
 * Départage : survivants avant éliminés ; éliminés au tour le plus tardif d'abord ;
 * cœurs restants ; victoires en Survie ; note gagnée en Survie ; note actuelle.
 * (Jamais les points du classement général.)
 */
export function rankSurvival(rows: SurvivalRow[], ratingOf: Map<string, number>): RankedSurvivor[] {
  const list = rows.map((r) => ({ ...r, rating: ratingOf.get(r.participant_id) ?? 0, alive: r.hearts > 0, rank: 0 }))
  list.sort(
    (a, b) =>
      Number(b.alive) - Number(a.alive) ||
      (b.eliminated_round ?? 99) - (a.eliminated_round ?? 99) ||
      b.hearts - a.hearts ||
      b.wins - a.wins ||
      b.rating_gain - a.rating_gain ||
      b.rating - a.rating ||
      a.participant_id.localeCompare(b.participant_id),
  )
  list.forEach((r, i) => (r.rank = i + 1))
  return list
}

/** Exploit possible : écart (au tirage) d'au moins 300 en faveur de l'adversaire. */
export function exploitFor(myRating: number | null | undefined, theirRating: number | null | undefined): boolean {
  return myRating != null && theirRating != null && theirRating - myRating >= EXPLOIT_GAP
}

/* ------------------------------------------------------------------ */
/* Tirage d'un tour                                                    */
/* ------------------------------------------------------------------ */

export interface SurvivalDraw {
  pairings: Pairing[]
  bye: string | null
  /** Paires déjà jouées pendant la Survie qu'on n'a pas pu éviter. */
  rematches: Array<[string, string]>
  /** Joueurs qui affrontent malgré tout un 2e adversaire noté 300+ au-dessus dans la journée (inévitable). */
  toughDoubles: string[]
}

/**
 * Tire un tour de Survie parmi les joueurs encore en vie.
 * - Exempt (nombre impair) : le moins de cœurs, jamais deux fois si possible.
 * - Groupes par cœurs (3, 2, 1), tirage au hasard dans le groupe ; un joueur en trop descend
 *   affronter le groupe suivant.
 * - Pas de rematch pendant la Survie si c'est évitable.
 * - Pas deux adversaires notés 300+ au-dessus le même jour (2 tours par jour) si c'est évitable :
 *   `history.toughToday` = joueurs qui en ont déjà affronté un au tour précédent du même jour.
 * - Couleurs : équilibrage habituel (historique du championnat).
 */
export function drawSurvivalRound(
  alive: Array<{ id: string; hearts: number; rating?: number }>,
  history: {
    survivalPairs: Array<[string, string]>
    survivalByes: string[]
    games: Array<{ white: string; black: string }>
    toughToday?: string[]
  },
  seed = Date.now(),
): SurvivalDraw {
  const rng = createRng(seed)
  const played = new Set(history.survivalPairs.map(([a, b]) => pairKey(a, b)))
  const byes = new Set(history.survivalByes)

  // Exempt
  let bye: string | null = null
  let pool = [...alive]
  if (pool.length % 2 === 1) {
    const cands = shuffle(pool, rng).sort((a, b) => Number(byes.has(a.id)) - Number(byes.has(b.id)) || a.hearts - b.hearts)
    bye = cands[0].id
    pool = pool.filter((p) => p.id !== bye)
  }

  // Ordre : groupes de cœurs décroissants, mélangés à l'intérieur.
  const heartsOf = new Map(pool.map((p) => [p.id, p.hearts]))
  const ratingOf = new Map(alive.map((p) => [p.id, p.rating ?? 0]))
  const tough = new Set(history.toughToday ?? [])
  /** a affronterait son 2e adversaire « 300+ au-dessus » de la journée. */
  const secondTough = (a: string, b: string) => tough.has(a) && ratingOf.get(b)! - ratingOf.get(a)! >= EXPLOIT_GAP
  const violates = (a: string, b: string) => secondTough(a, b) || secondTough(b, a)
  const levels = [...new Set(pool.map((p) => p.hearts))].sort((a, b) => b - a)
  const order = levels.flatMap((h) => shuffle(pool.filter((p) => p.hearts === h).map((p) => p.id), rng))
  const pos = new Map(order.map((id, i) => [id, i]))

  const solve = (allowRematch: boolean, allowTough: boolean): Array<[string, string]> | null => {
    const used = new Set<string>()
    const out: Array<[string, string]> = []
    let nodes = 0
    const rec = (): boolean => {
      if (++nodes > 200_000) return false
      const first = order.find((id) => !used.has(id))
      if (!first) return true
      used.add(first)
      // Partenaire : même nombre de cœurs d'abord, puis le plus proche ; à égalité, l'ordre tiré au sort.
      const cands = order
        .filter((id) => !used.has(id) && (allowRematch || !played.has(pairKey(first, id))) && (allowTough || !violates(first, id)))
        .sort((x, y) => Math.abs(heartsOf.get(x)! - heartsOf.get(first)!) - Math.abs(heartsOf.get(y)! - heartsOf.get(first)!) || pos.get(x)! - pos.get(y)!)
      for (const c of cands) {
        used.add(c)
        out.push([first, c])
        if (rec()) return true
        out.pop()
        used.delete(c)
      }
      used.delete(first)
      return false
    }
    return rec() ? out : null
  }
  // Priorité : aucune violation ; sinon on tolère d'abord un rematch, puis un 2e « 300+ » dans la journée.
  const pairs = solve(false, false) ?? solve(true, false) ?? solve(false, true) ?? solve(true, true) ?? []

  // Couleurs à partir de l'historique du championnat.
  const colors = new Map<string, ColorState>()
  const state = (id: string) => colors.get(id) ?? (colors.set(id, { balance: 0, recent: '' }), colors.get(id)!)
  for (const g of history.games) {
    state(g.white).balance += 1
    state(g.white).recent += 'w'
    state(g.black).balance -= 1
    state(g.black).recent += 'b'
  }
  pool.forEach((p) => state(p.id))
  const pairings = pairs.map(([a, b]) => {
    const p = assignColors(a, b, colors, rng)
    recordColors(p, colors)
    return p
  })
  return {
    pairings,
    bye,
    rematches: pairs.filter(([a, b]) => played.has(pairKey(a, b))),
    toughDoubles: pairs.flatMap(([a, b]) => [secondTough(a, b) ? a : null, secondTough(b, a) ? b : null]).filter((x): x is string => !!x),
  }
}

/* ------------------------------------------------------------------ */
/* Répartition du mercredi soir                                         */
/* ------------------------------------------------------------------ */

export interface Repartition {
  ok: boolean
  error?: string
  n: number
  kings: string[]
  challengers: string[]
  /** Qualifiés d'office pour le tableau des Challengers (E = 16 − C). */
  direct: string[]
  /** Barrage : meilleur classé contre moins bien classé (B = 2 × (C − 8) joueurs). */
  barrage: Array<[string, string]>
  /** Rois repêchés parmi les éliminés (moins de 8 survivants). */
  rescued: string[]
}

/** `ranking` = classement de la Survie (rankSurvival), du 1er au dernier. */
export function repartition(ranking: RankedSurvivor[]): Repartition {
  const n = ranking.length
  const ids = ranking.map((r) => r.participant_id)
  const empty: Repartition = { ok: false, n, kings: [], challengers: [], direct: [], barrage: [], rescued: [] }
  if (n < 16 || n > 24) return { ...empty, error: `Format prévu pour 16 à 24 joueurs (actuellement ${n}).` }
  const kings = ids.slice(0, KINGS)
  const challengers = ids.slice(KINGS)
  const c = challengers.length
  const e = 16 - c
  const b = 2 * (c - 8)
  const direct = challengers.slice(0, e)
  const pool = challengers.slice(e, e + b)
  const barrage: Array<[string, string]> = []
  for (let i = 0; i < pool.length / 2; i++) barrage.push([pool[i], pool[pool.length - 1 - i]])
  const rescued = ranking.slice(0, KINGS).filter((r) => !r.alive).map((r) => r.participant_id)
  return { ok: true, n, kings, challengers, direct, barrage, rescued }
}

/* ------------------------------------------------------------------ */
/* Calendrier des rondes de la semaine de Noël                          */
/* ------------------------------------------------------------------ */

/**
 * Date d'une ronde, en jours après le lundi 21 :
 * 1-2 → lun. · 3-4 → mar. · 5-6 → mer. (Survie) · 7-8 → jeu. 24 · 9-10 → ven. 25 · 11-16 → 26 au 31.
 */
export function roundDayOffset(round: number): number {
  if (round <= SURVIVAL_ROUNDS) return Math.floor((round - 1) / 2)
  if (round <= 8) return 3
  if (round <= 10) return 4
  return round - 6
}

export function roundDate(startIso: string, round: number): string {
  const [y, m, d] = startIso.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + roundDayOffset(round)))
  return dt.toISOString().slice(0, 10)
}

/** ⚡ sur un match de Survie : le joueur `meId` peut-il faire un exploit (notes figées au tirage) ? */
export function exploitPossible(
  m: { stage: string | null; white_id: string; black_id: string; white_rating_at_draw: number | null; black_rating_at_draw: number | null },
  meId: string | undefined,
): boolean {
  if (m.stage !== 'survival' || !meId) return false
  if (meId === m.white_id) return exploitFor(m.white_rating_at_draw, m.black_rating_at_draw)
  if (meId === m.black_id) return exploitFor(m.black_rating_at_draw, m.white_rating_at_draw)
  return false
}
