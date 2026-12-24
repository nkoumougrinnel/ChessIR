/**
 * DECEMBER CROWN — phase 4 : La Course aux Couronnes (module pur, testé).
 *
 * Deux couronnes : Rois et Challengers (les vainqueurs des tableaux du 25). Même format pour les deux.
 * Rondes de la semaine de Noël (dates explicites, voir survival.ts) :
 *   11    sam. 26 : duels pour un ticket entre les 4 perdants des quarts (têtes de série de Noël :
 *                  meilleur contre moins bon, 2e contre 3e)
 *   12    dim. 27 : les 2 perdants des demies contre les 2 gagnants du samedi (le perdant de demie le
 *                  mieux classé affronte le gagnant du samedi le moins bien classé). Les 2 gagnants
 *                  obtiennent les tickets (n°1 = le mieux classé).
 *                  Duels secs ; en cas de nulle, parties de départage jusqu'à un vainqueur.
 *   13    lun. 28 : défi du ticket n°2
 *   14    mar. 29 : défi du ticket n°1
 *   15    mer. 30 : défi du finaliste battu (ticket direct)
 *   16    jeu. 31 : revanche du champion du 25 (s'il a perdu sa couronne), puis le Choc des Couronnes :
 *                  porteur des Rois contre porteur des Challengers.
 * Règles : une seule chance par défieur, contre le porteur du moment ;
 * la couronne ne change de main que si le défieur GAGNE (nulle = le porteur la garde).
 * Couleurs : le défieur a les Blancs ; le champion a les Blancs pour sa revanche ; Choc : tirage au sort.
 * (« princes » reste dans les types pour l'historique ; ce format ne l'utilise plus.)
 */
import { tieMatches, tieState, type NewXMatch, type Tie, type XMatch } from './christmas'

export type CrownEvent = 'kings' | 'princes' | 'challengers'

export const TICKET_ROUNDS = [11, 12]
export const REVENGE_ROUND = 16
export const CLASH_ROUND = 16
export const TICKETS: Record<CrownEvent, number> = { kings: 2, princes: 0, challengers: 2 }

/** Rang dans la file (du moins bien classé au mieux classé) et journée de chaque défi. */
export const QUEUE_PLAN: Record<CrownEvent, Array<{ ticket: number | 'finalist'; round: number }>> = {
  kings: [
    { ticket: 2, round: 13 },
    { ticket: 1, round: 14 },
    { ticket: 'finalist', round: 15 },
  ],
  // Historique (format à trois niveaux) : file fixe 4e puis 3e.
  princes: [
    { ticket: 1, round: 13 },
    { ticket: 2, round: 14 },
    { ticket: 'finalist', round: 15 },
  ],
  challengers: [
    { ticket: 2, round: 13 },
    { ticket: 1, round: 14 },
    { ticket: 'finalist', round: 15 },
  ],
}

const done = (m: XMatch) => m.status === 'validated' || m.status === 'unplayed'
const prefix = (e: CrownEvent) => (e === 'kings' ? 'K' : e === 'princes' ? 'P' : 'C')

/** Tableau à élimination de l'événement (quarts, demies, finale). */
export interface CrownKnockout {
  qf: Tie[]
  sf: Tie[]
  final: Tie
}

/** Duels pour un ticket : samedi (perdants des quarts), dimanche (perdants des demies contre gagnants du samedi). */
export interface TicketDuels {
  sat: Tie[]
  sun: Tie[]
}

/** Trie par tête de série de Noël (christmas_seed le plus bas d'abord ; inconnus à la fin). */
const bySeed = (ids: Array<string | undefined>, seedOf: Map<string, number>) =>
  [...ids].sort((x, y) => (x ? (seedOf.get(x) ?? 99) : 999) - (y ? (seedOf.get(y) ?? 99) : 999))

/** Duel où « a » est la meilleure tête de série ; départage jusqu'à un vainqueur. */
function duel(key: string, x: string | undefined, y: string | undefined, matches: XMatch[], seedOf: Map<string, number>): Tie {
  const [a, b] = bySeed([x, y], seedOf)
  return tieState(key, a, b, matches, { untilWinner: true })
}

export function ticketDuels(event: CrownEvent, ko: CrownKnockout, matches: XMatch[], seedOf: Map<string, number>): TicketDuels {
  const p = prefix(event)
  const own = matches.filter((m) => m.event === event)
  const qfLosers = ko.qf.every((t) => t.status === 'decided') ? bySeed(ko.qf.map((t) => t.loser), seedOf) : []
  const sat = [
    duel(`${p}-T1`, qfLosers[0], qfLosers[3], own, seedOf),
    duel(`${p}-T2`, qfLosers[1], qfLosers[2], own, seedOf),
  ]
  const sfLosers = ko.sf.every((t) => t.status === 'decided') ? bySeed(ko.sf.map((t) => t.loser), seedOf) : []
  const satWinners = sat.every((t) => t.status === 'decided') ? bySeed(sat.map((t) => t.winner), seedOf) : []
  const sun = [
    duel(`${p}-T3`, sfLosers[0], satWinners[1], own, seedOf),
    duel(`${p}-T4`, sfLosers[1], satWinners[0], own, seedOf),
  ]
  return { sat, sun }
}

/** Prochains duels à publier (samedi, puis dimanche une fois les duels du samedi décidés). */
export function nextTicketDuels(state: CrownState): { round: number; matches: NewXMatch[] } | null {
  const ready = (ties: Tie[]) => ties.every((t) => t.a && t.b && t.legs.length === 0)
  const { sat, sun } = state.duels
  if (ready(sat)) return { round: TICKET_ROUNDS[0], matches: sat.flatMap((t) => tieMatches(t, state.event as 'kings' | 'challengers', 'ticket', false)) }
  if (sat.every((t) => t.status === 'decided') && ready(sun))
    return { round: TICKET_ROUNDS[1], matches: sun.flatMap((t) => tieMatches(t, state.event as 'kings' | 'challengers', 'ticket', false)) }
  return null
}

export interface ChallengeStep {
  order: number
  key: string
  round: number
  challenger?: string
  label: string
  /** Porteur au moment du défi. */
  holder?: string
  match?: XMatch
  outcome: 'waiting' | 'pending' | 'taken' | 'held' | 'drawn'
}

export interface CrownState {
  event: CrownEvent
  champion?: string
  finalist?: string
  /** Les 6 éliminés du tableau de 8 (perdants des quarts et des demies). */
  eliminated: string[]
  duels: TicketDuels
  ticketsPublished: boolean
  ticketsDone: boolean
  /** tickets[0] = ticket n°1 (le mieux classé). */
  tickets: string[]
  steps: ChallengeStep[]
  /** Prochain défi à publier (le précédent doit être joué). */
  next?: ChallengeStep
  holder?: string
  challengesDone: boolean
  revenge: { needed: boolean; match?: XMatch; done: boolean }
  /** Porteur définitif du 31 (avant le Choc). */
  finalHolder?: string
}

export function crownState(event: CrownEvent, ko: CrownKnockout, matches: XMatch[], seedOf: Map<string, number>): CrownState {
  const champion = ko.final.winner
  const finalist = ko.final.loser
  const eliminated = [...ko.qf.map((t) => t.loser), ...ko.sf.map((t) => t.loser)].filter((id): id is string => !!id)
  const duels = ticketDuels(event, ko, matches, seedOf)
  const ticketsPublished = duels.sat.some((t) => t.legs.length > 0)
  const ticketsDone = duels.sun.every((t) => t.status === 'decided')
  // Ticket n°1 = le mieux classé des deux gagnants du dimanche.
  const tickets = ticketsDone ? (bySeed(duels.sun.map((t) => t.winner), seedOf) as string[]) : []

  let holder = champion
  const steps: ChallengeStep[] = QUEUE_PLAN[event].map((plan, i) => {
    const challenger = plan.ticket === 'finalist' ? finalist : tickets[plan.ticket - 1]
    const label = plan.ticket === 'finalist' ? 'Finaliste battu' : `Ticket n°${plan.ticket}`
    return { order: i + 1, key: `${prefix(event)}-CH${i + 1}`, round: plan.round, challenger, label, outcome: 'waiting' as const }
  })
  let blocked = !ticketsDone || !champion
  let next: ChallengeStep | undefined
  for (const step of steps) {
    if (blocked) break
    step.holder = holder
    step.match = matches.find((m) => m.tieKey === step.key && m.stage === 'challenge')
    if (!step.match) {
      next = step
      blocked = true
      break
    }
    if (!done(step.match)) {
      step.outcome = 'pending'
      blocked = true
      break
    }
    const m = step.match
    const winner = m.status === 'validated' && m.result !== 'draw' ? (m.result === 'white_win' ? m.white : m.black) : null
    if (winner && winner === step.challenger) {
      step.outcome = 'taken'
      holder = step.challenger
    } else step.outcome = m.status === 'validated' && m.result === 'draw' ? 'drawn' : 'held'
  }
  const challengesDone = steps.every((s) => s.outcome !== 'waiting' && s.outcome !== 'pending')

  // Revanche : le champion du 25 qui a perdu sa couronne défie le porteur du moment.
  const revengeMatch = matches.find((m) => m.tieKey === `${prefix(event)}-REV`)
  const revengeNeeded = challengesDone && !!champion && holder !== champion
  let revengeDone = !revengeNeeded
  if (revengeNeeded && revengeMatch && done(revengeMatch)) {
    revengeDone = true
    const winner = revengeMatch.status === 'validated' && revengeMatch.result !== 'draw' ? (revengeMatch.result === 'white_win' ? revengeMatch.white : revengeMatch.black) : null
    if (winner === champion) holder = champion
  }

  return {
    event,
    champion,
    finalist,
    eliminated,
    duels,
    ticketsPublished,
    ticketsDone,
    tickets,
    steps,
    next,
    holder,
    challengesDone,
    revenge: { needed: revengeNeeded, match: revengeMatch, done: revengeDone },
    finalHolder: challengesDone && revengeDone ? holder : undefined,
  }
}

/** Défi : le défieur (Blancs) contre le porteur du moment. */
export function challengeMatch(state: CrownState): NewXMatch | null {
  const step = state.next
  if (!step?.challenger || !state.holder) return null
  return { white: step.challenger, black: state.holder, event: state.event, stage: 'challenge', tie_key: step.key }
}

export function revengeMatch(state: CrownState): NewXMatch | null {
  if (!state.revenge.needed || state.revenge.match || !state.champion || !state.holder) return null
  return { white: state.champion, black: state.holder, event: state.event, stage: 'revenge', tie_key: `${prefix(state.event)}-REV` }
}

/** Une rencontre sèche du Choc : « a » = meilleure note (passe si la partie décisive est nulle). */
function clashPair(key: string, x: string | undefined, y: string | undefined, matches: XMatch[], ratingOf: Map<string, number>): Tie {
  const leg = matches.find((m) => m.tieKey === key && m.stage === 'clash')
  const [p, q] = leg ? [leg.white, leg.black] : [x, y]
  const [a, b] = p && q && (ratingOf.get(q) ?? 0) > (ratingOf.get(p) ?? 0) ? [q, p] : [p, q]
  return tieState(key, a, b, matches)
}

export interface Clash {
  /** Le Choc du 31 : porteur des Rois contre porteur des Challengers. */
  final: Tie
  winner?: string
}

export function clashState(kings: CrownState, challengers: CrownState, matches: XMatch[], ratingOf: Map<string, number>): Clash {
  const final = clashPair('CLASH', kings.finalHolder, challengers.finalHolder, matches, ratingOf)
  return { final, winner: final.winner }
}

export function clashMatch(tie: Tie, random: () => number = Math.random): NewXMatch | null {
  if (!tie.a || !tie.b || tie.legs.length > 0) return null
  const aWhite = random() < 0.5
  return { white: aWhite ? tie.a : tie.b, black: aWhite ? tie.b : tie.a, event: 'clash', stage: 'clash', tie_key: tie.key }
}

/* ------------------------------------------------------------------ */
/* Titres et badges à décerner                                          */
/* ------------------------------------------------------------------ */

export interface PendingAward {
  participantId: string
  code: string
  note: string
}

export function crownAwards(kings: CrownState, challengers: CrownState, clash: Clash): PendingAward[] {
  const out: PendingAward[] = []
  const push = (participantId: string | undefined, code: string, note: string) => participantId && out.push({ participantId, code, note })
  push(kings.champion, 'king_of_chessir', 'Vainqueur du Tournoi des Rois')
  push(challengers.champion, 'challengers_champion', 'Vainqueur de la Coupe des Challengers')
  for (const s of [kings, challengers]) {
    const crown = s.event === 'kings' ? 'couronne des Rois' : 'couronne des Challengers'
    for (const t of s.tickets) push(t, 'golden_ticket', `Ticket pour la ${crown}`)
    for (const step of s.steps) {
      if (step.outcome === 'taken') push(step.challenger, 'regicide', `A pris la ${crown}`)
      if (step.outcome === 'drawn') push(step.challenger, 'held_the_king', `Nulle contre le porteur de la ${crown}`)
    }
    // Indéboulonnable : le même porteur résiste à 3 défis de suite.
    let streak = 0
    let last: string | undefined
    for (const step of s.steps) {
      if (step.outcome === 'held' || step.outcome === 'drawn') {
        streak = step.holder === last ? streak + 1 : 1
        last = step.holder
        if (streak >= 3) push(step.holder, 'unshakeable', `A défendu la ${crown} 3 fois de suite`)
      } else if (step.outcome === 'taken') {
        streak = 0
        last = step.challenger
      }
    }
    const rev = s.revenge.match
    if (rev && rev.status === 'validated' && rev.result === 'draw') push(s.champion, 'held_the_king', `Nulle en revanche pour la ${crown}`)
    if (rev && rev.status === 'validated' && rev.result !== 'draw') {
      const w = rev.result === 'white_win' ? rev.white : rev.black
      if (w === s.champion) push(s.champion, 'king_returns', `A repris la ${crown} le 31`)
    }
  }
  if (clash.final.status === 'decided') push(clash.final.winner, 'clash_winner', 'Vainqueur du Choc des Couronnes')
  // Un badge ne s'obtient qu'une fois : dédoublonnage.
  const seen = new Set<string>()
  return out.filter((a) => {
    const key = `${a.participantId}|${a.code}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

/** Badges des Tournois de Noël : finalistes du 25 et outsiders (tête de série moins bien classée qui passe). */
export function christmasAwards(finals: Tie[], ties: Tie[]): PendingAward[] {
  const out: PendingAward[] = []
  for (const f of finals) {
    if (f.legs.length === 0) continue
    for (const id of [f.a, f.b]) if (id) out.push({ participantId: id, code: 'finalist_25', note: 'Finale du 25 décembre' })
  }
  // Dans chaque confrontation, « a » est la meilleure tête de série : si « b » passe, c'est un exploit.
  for (const t of [...ties, ...finals]) {
    if (t.status === 'decided' && t.b && t.winner === t.b) out.push({ participantId: t.b, code: 'xmas_outsider', note: 'A éliminé une tête de série mieux classée' })
  }
  return out
}

/** Fidèle au poste : aucun forfait sur tout le mois et au moins un match joué. */
export function loyalAwards(matches: Array<{ white: string; black: string; status: string }>, players: string[]): PendingAward[] {
  return players
    .filter((id) => {
      const mine = matches.filter((m) => m.white === id || m.black === id)
      return mine.length > 0 && mine.every((m) => m.status === 'validated')
    })
    .map((id) => ({ participantId: id, code: 'loyal', note: 'Tous ses matchs de décembre joués' }))
}
