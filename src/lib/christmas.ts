/**
 * DECEMBER CROWN — phase 3 : Les Tournois de Noël (module pur, testé).
 *
 * Trois niveaux par note au 20/12 : Rois (1-4), Princes (5-8), Challengers (9 et +).
 * Calendrier (rondes = jours, à partir du lundi 21/12) :
 *   1-3 (lun → mer) Rois et Princes : mini-championnat (chacun joue les 3 autres)
 *                   Challengers : 3 tours par note proche
 *   4 (jeu)         Rois et Princes : match pour la 3e place · Challengers : demies + classement
 *   5 (ven)         FINALES (1er contre 2e chez les Rois et les Princes ; finale des Challengers)
 * Une confrontation à égalité se départage par une partie décisive en blitz
 * (même jour que la dernière manche) ; si elle est nulle ou non jouée,
 * la meilleure tête de série se qualifie.
 */
import { generateWeekDraw } from './pairing'

export type ChristmasEvent = 'kings' | 'princes' | 'challengers' | 'clash' | 'survival'
export type GroupEvent = 'kings' | 'princes'
export type ChristmasStage =
  | 'qf' | 'sf' | 'final' | 'swiss' | 'semi' | 'placement' | 'tiebreak' | 'ticket' | 'challenge' | 'revenge' | 'clash' | 'rr' | 'third' | 'survival' | 'barrage'

/** Rois = 4 meilleures notes, Princes = les 4 suivantes. */
export const KINGS_COUNT = 4
export const PRINCES_COUNT = 4
export const EVENT_PREFIX: Record<Exclude<ChristmasEvent, 'clash' | 'survival'>, string> = { kings: 'K', princes: 'P', challengers: 'C' }
export const EVENT_NAME: Record<Exclude<ChristmasEvent, 'clash' | 'survival'>, { cup: string; crown: string; champion: string }> = {
  kings: { cup: 'Tournoi des Rois', crown: 'Couronne des Rois', champion: 'Roi de Chess IR' },
  princes: { cup: 'Tournoi des Princes', crown: 'Couronne des Princes', champion: 'Champion des Princes' },
  challengers: { cup: 'Coupe des Challengers', crown: 'Couronne des Challengers', champion: 'Champion des Challengers' },
}

export interface XMatch {
  id: string
  round: number
  white: string
  black: string
  status: string
  result: 'white_win' | 'black_win' | 'draw' | null
  event: ChristmasEvent | null
  stage: ChristmasStage | null
  leg: number | null
  tieKey: string | null
}

export interface NewXMatch {
  white: string
  black: string
  event: ChristmasEvent
  stage: ChristmasStage
  leg?: number
  tie_key?: string
}

export const ROUND_OF: Record<string, number> = { qf: 2, sf: 4, final: 5, semi: 4, third: 4 }

/** Qualification par note : 4 Rois, 4 Princes, les autres Challengers (tête de série = ordre). */
export function qualify(players: Array<{ id: string; rating: number }>) {
  const sorted = [...players].sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id))
  const ids = sorted.map((p) => p.id)
  return {
    kings: ids.slice(0, KINGS_COUNT),
    princes: ids.slice(KINGS_COUNT, KINGS_COUNT + PRINCES_COUNT),
    challengers: ids.slice(KINGS_COUNT + PRINCES_COUNT),
  }
}

/* ------------------------------------------------------------------ */
/* Confrontations (aller-retour ou match sec) et partie décisive        */
/* ------------------------------------------------------------------ */

export interface Tie {
  key: string
  /** a = meilleure tête de série (Blancs à l'aller). */
  a?: string
  b?: string
  scoreA: number
  scoreB: number
  status: 'waiting' | 'playing' | 'needs_tiebreak' | 'decided'
  winner?: string
  loser?: string
  /** Décidé par la partie décisive, ou par la tête de série si elle était nulle. */
  decidedBy?: 'games' | 'tiebreak' | 'seed' | 'rank'
  legs: XMatch[]
  tiebreak?: XMatch
}

const done = (m: XMatch) => m.status === 'validated' || m.status === 'unplayed'
const whitePts = (m: XMatch) => (m.status !== 'validated' ? 0 : m.result === 'white_win' ? 1 : m.result === 'draw' ? 0.5 : 0)
const blackPts = (m: XMatch) => (m.status !== 'validated' ? 0 : m.result === 'black_win' ? 1 : m.result === 'draw' ? 0.5 : 0)

export function tieState(
  key: string,
  a: string | undefined,
  b: string | undefined,
  matches: XMatch[],
  /** `untilWinner` : une partie de départage nulle en appelle une autre (pas de passage à la tête de série). */
  opts: { untilWinner?: boolean } = {},
): Tie {
  const legs = matches.filter((m) => m.tieKey === key && m.stage !== 'tiebreak').sort((x, y) => (x.leg ?? 1) - (y.leg ?? 1))
  const tiebreaks = matches.filter((m) => m.tieKey === key && m.stage === 'tiebreak')
  const decisive = tiebreaks.find((m) => m.status === 'validated' && m.result && m.result !== 'draw')
  const pending = tiebreaks.find((m) => !done(m))
  const tiebreak = decisive ?? pending ?? tiebreaks[0]
  const tie: Tie = { key, a, b, scoreA: 0, scoreB: 0, status: 'waiting', legs, tiebreak }
  if (!a || !b || legs.length === 0) return tie
  for (const m of legs) {
    tie.scoreA += m.white === a ? whitePts(m) : blackPts(m)
    tie.scoreB += m.white === b ? whitePts(m) : blackPts(m)
  }
  if (!legs.every(done)) return { ...tie, status: 'playing' }
  const decide = (winner: string, by: Tie['decidedBy']): Tie => ({ ...tie, status: 'decided', winner, loser: winner === a ? b : a, decidedBy: by })
  if (tie.scoreA !== tie.scoreB) return decide(tie.scoreA > tie.scoreB ? a : b, 'games')
  if (decisive) return decide(decisive.result === 'white_win' ? decisive.white : decisive.black, 'tiebreak')
  if (pending) return { ...tie, status: 'playing' }
  if (tiebreaks.length === 0) return { ...tie, status: 'needs_tiebreak' }
  // Départage non joué : décision de l'administrateur, la meilleure tête de série passe.
  if (tiebreaks.some((m) => m.status === 'unplayed')) return decide(a, 'seed')
  // Toutes les parties de départage sont nulles.
  return opts.untilWinner ? { ...tie, status: 'needs_tiebreak' } : decide(a, 'seed')
}

/* ------------------------------------------------------------------ */
/* Tournoi des Rois                                                     */
/* ------------------------------------------------------------------ */

/** Quarts : 1-8, 4-5 (→ demie 1) ; 2-7, 3-6 (→ demie 2). */
export const KINGS_QF: Array<[number, number]> = [
  [1, 8],
  [4, 5],
  [2, 7],
  [3, 6],
]

export interface KingsBracket {
  qf: Tie[]
  sf: Tie[]
  final: Tie
  champion?: string
}

/** `seeds[0]` = tête de série n°1. */
export function kingsBracket(seeds: string[], matches: XMatch[]): KingsBracket {
  const seedOf = new Map(seeds.map((id, i) => [id, i + 1]))
  const ordered = (x?: string, y?: string): [string | undefined, string | undefined] =>
    x && y && (seedOf.get(y) ?? 99) < (seedOf.get(x) ?? 99) ? [y, x] : [x, y]
  const qf = KINGS_QF.map(([s1, s2], i) => tieState(`K-QF${i + 1}`, seeds[s1 - 1], seeds[s2 - 1], matches))
  const sf = [0, 1].map((i) => {
    const [a, b] = ordered(qf[2 * i].winner, qf[2 * i + 1].winner)
    return tieState(`K-SF${i + 1}`, a, b, matches)
  })
  const [fa, fb] = ordered(sf[0].winner, sf[1].winner)
  const final = tieState('K-F', fa, fb, matches)
  return { qf, sf, final, champion: final.winner }
}

/** Matchs d'une confrontation : aller-retour (Blancs à la meilleure tête de série à l'aller) ou match sec. */
export function tieMatches(tie: Tie, event: ChristmasEvent, stage: ChristmasStage, twoLegs: boolean): Array<NewXMatch & { round?: number }> {
  if (!tie.a || !tie.b) return []
  const base = { event, stage, tie_key: tie.key }
  if (!twoLegs) return [{ ...base, white: tie.a, black: tie.b }]
  return [
    { ...base, white: tie.a, black: tie.b, leg: 1 },
    { ...base, white: tie.b, black: tie.a, leg: 2 },
  ]
}

/** Partie décisive en blitz : couleurs tirées au sort. */
export function tiebreakMatch(tie: Tie, event: ChristmasEvent, random: () => number = Math.random): NewXMatch | null {
  if (tie.status !== 'needs_tiebreak' || !tie.a || !tie.b) return null
  const aWhite = random() < 0.5
  return { white: aWhite ? tie.a : tie.b, black: aWhite ? tie.b : tie.a, event, stage: 'tiebreak', tie_key: tie.key }
}

/* ------------------------------------------------------------------ */
/* Coupe des Challengers                                                */
/* ------------------------------------------------------------------ */

/** Trois tours par note proche (sans rejouer un adversaire), calculés d'avance. */
export function challengersSwiss(players: Array<{ id: string; rating: number }>, seed = Date.now()): NewXMatch[][] {
  const ordered = [...players].sort((a, b) => b.rating - a.rating)
  const draw = generateWeekDraw(
    ordered.map((p, i) => ({ id: p.id, points: 0, rank: i + 1, rating: p.rating })),
    { games: [], byes: [] },
    { random: false, optimal: true, seed },
  )
  return draw.rounds.map((r) =>
    r.pairings.map((p) => ({ white: p.white, black: p.black, event: 'challengers' as const, stage: 'swiss' as const })),
  )
}

export interface ChallengerRow {
  id: string
  played: number
  wins: number
  draws: number
  losses: number
  points: number
  rank: number
}

/** Classement après les tours (3/1/0, puis victoires, puis note). */
export function challengersTable(players: string[], matches: XMatch[], ratingOf: Map<string, number>): ChallengerRow[] {
  const rows = new Map(players.map((id) => [id, { id, played: 0, wins: 0, draws: 0, losses: 0, points: 0, rank: 0 }]))
  for (const m of matches) {
    if (m.event !== 'challengers' || m.stage !== 'swiss' || m.status !== 'validated' || !m.result) continue
    const w = rows.get(m.white)
    const b = rows.get(m.black)
    if (!w || !b) continue
    w.played++
    b.played++
    if (m.result === 'draw') {
      w.draws++, b.draws++, (w.points += 1), (b.points += 1)
    } else {
      const [win, loss] = m.result === 'white_win' ? [w, b] : [b, w]
      win.wins++
      win.points += 3
      loss.losses++
    }
  }
  const list = [...rows.values()].sort(
    (x, y) => y.points - x.points || y.wins - x.wins || (ratingOf.get(y.id) ?? 0) - (ratingOf.get(x.id) ?? 0),
  )
  list.forEach((r, i) => (r.rank = i + 1))
  return list
}

/** Jeudi : demies (1-4, 2-3) et matchs de classement (5-6, 7-8, …) en un match sec. */
export function challengersKnockout(table: ChallengerRow[]): { semis: Tie[]; placements: Tie[] } {
  const id = (rank: number) => table[rank - 1]?.id
  const empty = (key: string, a?: string, b?: string): Tie => ({ key, a, b, scoreA: 0, scoreB: 0, status: 'waiting', legs: [] })
  const semis = [empty('C-SF1', id(1), id(4)), empty('C-SF2', id(2), id(3))]
  const placements: Tie[] = []
  for (let r = 5; r + 1 <= table.length; r += 2) placements.push(empty(`C-P${r}`, id(r), id(r + 1)))
  return { semis, placements }
}

export interface ChallengersCup {
  table: ChallengerRow[]
  swissDone: boolean
  semis: Tie[]
  placements: Tie[]
  final: Tie
  champion?: string
}

export function challengersCup(players: string[], matches: XMatch[], ratingOf: Map<string, number>): ChallengersCup {
  const table = challengersTable(players, matches, ratingOf)
  const swiss = matches.filter((m) => m.event === 'challengers' && m.stage === 'swiss')
  const swissDone = swiss.length > 0 && swiss.every(done) && new Set(swiss.map((m) => m.round)).size >= 3
  const plan = challengersKnockout(table)
  // Une fois publiées, les demies sont figées par leurs matchs (et non recalculées depuis le classement).
  const fromMatches = (key: string, fallback: Tie) => {
    const leg = matches.find((m) => m.tieKey === key && m.stage !== 'tiebreak')
    return leg ? tieState(key, leg.white, leg.black, matches) : fallback
  }
  const semis = plan.semis.map((t) => fromMatches(t.key, t))
  // Match de classement nul : pas de partie décisive, la place revient au mieux classé des 3 tours (« a »).
  const placements = plan.placements.map((t) => {
    const s = fromMatches(t.key, t)
    return s.status === 'needs_tiebreak' && s.a ? { ...s, status: 'decided' as const, winner: s.a, loser: s.b, decidedBy: 'rank' as const } : s
  })
  const [fa, fb] = [semis[0].winner, semis[1].winner]
  const finalLeg = matches.find((m) => m.tieKey === 'C-F' && m.stage !== 'tiebreak')
  const final = tieState('C-F', finalLeg?.white ?? fa, finalLeg?.black ?? fb, matches)
  return { table, swissDone, semis, placements, final, champion: final.winner }
}

/* ------------------------------------------------------------------ */
/* Rois et Princes : mini-championnat à 4, puis finale et 3e place      */
/* ------------------------------------------------------------------ */

/** Les 3 journées du mini-championnat (têtes de série 1..4), couleurs équilibrées (1 ou 2 fois les Blancs). */
export function groupRounds(seeds: string[], event: GroupEvent): NewXMatch[][] {
  const [s1, s2, s3, s4] = seeds
  const plan: Array<Array<[string, string]>> = [
    [[s1, s4], [s2, s3]],
    [[s3, s1], [s4, s2]],
    [[s2, s1], [s3, s4]],
  ]
  return plan.map((r) => r.map(([white, black]) => ({ white, black, event, stage: 'rr' as const, tie_key: `${EVENT_PREFIX[event]}-RR` })))
}

/** Classement du mini-championnat : 3/1/0, puis victoires, puis confrontation directe, puis tête de série. */
export function groupTable(seeds: string[], matches: XMatch[], event: GroupEvent): ChallengerRow[] {
  const rows = new Map(seeds.map((id) => [id, { id, played: 0, wins: 0, draws: 0, losses: 0, points: 0, rank: 0 }]))
  const h2h = new Map<string, number>()
  for (const m of matches) {
    if (m.event !== event || m.stage !== 'rr' || m.status !== 'validated' || !m.result) continue
    const w = rows.get(m.white)
    const b = rows.get(m.black)
    if (!w || !b) continue
    w.played++
    b.played++
    if (m.result === 'draw') {
      w.draws++, b.draws++, (w.points += 1), (b.points += 1)
    } else {
      const [win, loss] = m.result === 'white_win' ? [w, b] : [b, w]
      win.wins++
      win.points += 3
      loss.losses++
      h2h.set(`${win.id}>${loss.id}`, 1)
    }
  }
  const seedOf = new Map(seeds.map((id, i) => [id, i]))
  const list = [...rows.values()].sort(
    (x, y) =>
      y.points - x.points ||
      y.wins - x.wins ||
      (h2h.get(`${y.id}>${x.id}`) ?? 0) - (h2h.get(`${x.id}>${y.id}`) ?? 0) ||
      seedOf.get(x.id)! - seedOf.get(y.id)!,
  )
  list.forEach((r, i) => (r.rank = i + 1))
  return list
}

export interface GroupCup {
  event: GroupEvent
  seeds: string[]
  table: ChallengerRow[]
  rrDone: boolean
  final: Tie
  third: Tie
  champion?: string
  /** Classement final (1 → 4) une fois la finale et la 3e place jouées. */
  standing: string[]
}

export function groupCup(seeds: string[], matches: XMatch[], event: GroupEvent): GroupCup {
  const table = groupTable(seeds, matches, event)
  const rr = matches.filter((m) => m.event === event && m.stage === 'rr')
  const rrDone = rr.length >= 6 && rr.every(done)
  const P = EVENT_PREFIX[event]
  // Une fois publiés, finale et 3e place sont figées par leurs matchs (« a » = mieux classé = Blancs).
  const fixed = (key: string, a?: string, b?: string) => {
    const leg = matches.find((m) => m.tieKey === key && m.stage !== 'tiebreak')
    return leg ? tieState(key, leg.white, leg.black, matches) : tieState(key, rrDone ? a : undefined, rrDone ? b : undefined, matches)
  }
  const final = fixed(`${P}-F`, table[0]?.id, table[1]?.id)
  const third = fixed(`${P}-3`, table[2]?.id, table[3]?.id)
  const standing =
    final.winner && third.winner ? [final.winner, final.loser!, third.winner, third.loser!] : []
  return { event, seeds, table, rrDone, final, third, champion: final.winner, standing }
}

/** Libellé lisible d'un match de Noël (cartes, notifications). */
export function stageLabel(m: Pick<XMatch, 'event' | 'leg'> & { stage: XMatch['stage'] | 'duel' }): string | null {
  // Le duel pour un masque (janvier) n'a pas de libellé de Noël.
  if (!m.event || !m.stage || m.stage === 'duel') return null
  const crownStage = m.stage === 'ticket' || m.stage === 'challenge' || m.stage === 'revenge'
  if (m.event === 'survival') return 'La Survie'
  const ev = m.event === 'clash' ? 'Choc des Couronnes' : crownStage ? EVENT_NAME[m.event].crown : EVENT_NAME[m.event].cup
  const st: Record<ChristmasStage, string> = {
    qf: 'Quart de finale',
    sf: 'Demi-finale',
    semi: 'Demi-finale',
    final: 'FINALE',
    swiss: 'Tour',
    placement: 'Match de classement',
    tiebreak: 'Partie décisive (blitz)',
    ticket: 'Duel pour un ticket',
    challenge: 'Défi pour la couronne',
    revenge: 'Revanche du champion',
    clash: '31 décembre',
    rr: 'Mini-championnat',
    third: 'Match pour la 3e place',
    survival: 'Tour',
    barrage: 'Barrage',
  }
  const leg = m.leg === 1 ? ' aller' : m.leg === 2 ? ' retour' : ''
  return `${ev} · ${st[m.stage]}${leg}`
}

/* ------------------------------------------------------------------ */
/* Élimination directe à 8 (format « la Survie », 24 et 25 décembre)    */
/* ------------------------------------------------------------------ */

/** Quarts : 1-8, 4-5 (→ demie 1) ; 3-6, 2-7 (→ demie 2). Un match sec par tour. */
export const KO_ORDER: Array<[number, number]> = [
  [1, 8],
  [4, 5],
  [3, 6],
  [2, 7],
]

export interface Knockout8 {
  qf: Tie[]
  sf: Tie[]
  final: Tie
  third: Tie
  champion?: string
}

/** Tableau de 8 (têtes de série dans l'ordre ; `undefined` tant qu'une place n'est pas connue). */
export function knockout8(prefix: string, seeds: Array<string | undefined>, matches: XMatch[]): Knockout8 {
  const seedOf = new Map(seeds.map((id, i) => [id, i + 1]))
  const ordered = (x?: string, y?: string): [string | undefined, string | undefined] =>
    x && y && (seedOf.get(y) ?? 99) < (seedOf.get(x) ?? 99) ? [y, x] : [x, y]
  const qf = KO_ORDER.map(([a, b], i) => tieState(`${prefix}-QF${i + 1}`, seeds[a - 1], seeds[b - 1], matches))
  const sf = [0, 1].map((i) => {
    const [a, b] = ordered(qf[2 * i].winner, qf[2 * i + 1].winner)
    return tieState(`${prefix}-SF${i + 1}`, a, b, matches)
  })
  const [fa, fb] = ordered(sf[0].winner, sf[1].winner)
  const [ta, tb] = ordered(sf[0].loser, sf[1].loser)
  const final = tieState(`${prefix}-F`, fa, fb, matches)
  return { qf, sf, final, third: tieState(`${prefix}-3`, ta, tb, matches), champion: final.winner }
}

export interface ChallengersBracket extends Knockout8 {
  /** Qualifiés d'office (E = 16 − C), dans l'ordre de la Survie. */
  direct: string[]
  /** Barrage : meilleur classé contre moins bien classé. */
  barrage: Tie[]
  ok: boolean
}

/** Challengers : barrage (C − 8 matchs) puis tableau de 8 (qualifiés d'office d'abord, puis vainqueurs du barrage). */
export function challengersBracket(seeds: string[], matches: XMatch[]): ChallengersBracket {
  const c = seeds.length
  const ok = c >= 8 && c <= 16
  const e = Math.max(0, 16 - c)
  const direct = seeds.slice(0, Math.min(e, c))
  const pool = ok ? seeds.slice(e, e + 2 * (c - 8)) : []
  const barrage = Array.from({ length: pool.length / 2 }, (_, i) => tieState(`C-B${i + 1}`, pool[i], pool[pool.length - 1 - i], matches))
  const qfSeeds = [...direct, ...barrage.map((t) => t.winner)]
  return { ...knockout8('C', qfSeeds, matches), direct, barrage, ok }
}
