/**
 * DECEMBER CROWN — phase 4 : La Course aux Couronnes (module pur, testé).
 *
 * Journées de la semaine de Noël prolongée (1 = lundi 21/12) :
 *   6-7  sam. 26 / dim. 27 : manches à tickets des Challengers (éliminés, 2 rondes, note proche)
 *   8    lun. 28 : défis   Rois / Princes : 4e du tournoi      Challengers : tickets 5 puis 4
 *   9    mar. 29 : défis   Rois / Princes : 3e du tournoi      Challengers : tickets 3 puis 2
 *   10   mer. 30 : défis   Rois / Princes : finaliste battu    Challengers : ticket 1 puis finaliste battu
 *   11   jeu. 31 : revanche du champion du 25 (s'il a perdu sa couronne), puis le Choc des Couronnes :
 *                  demie porteur des Princes contre porteur des Challengers, puis le vainqueur contre le porteur des Rois.
 * Règles : file fixée le 26, jamais réinitialisée ; une seule chance par défieur, contre le porteur
 * du moment ; la couronne ne change de main que si le défieur GAGNE (nulle = le porteur la garde).
 * Couleurs : le défieur a les Blancs ; le champion a les Blancs pour sa revanche ; Choc : tirage au sort.
 */
import { generateWeekDraw } from './pairing'
import { tieState, type NewXMatch, type Tie, type XMatch } from './christmas'

export type CrownEvent = 'kings' | 'princes' | 'challengers'

export const TICKET_ROUNDS = [6, 7]
export const REVENGE_ROUND = 11
export const CLASH_ROUND = 11
/** Seuls les Challengers ont des manches à tickets ; Rois et Princes défient dans l'ordre du classement final. */
export const TICKETS: Record<CrownEvent, number> = { kings: 0, princes: 0, challengers: 5 }

/** Rang dans la file (du moins bien classé au mieux classé) et journée de chaque défi. */
export const QUEUE_PLAN: Record<CrownEvent, Array<{ ticket: number | 'finalist'; round: number }>> = {
  // Rois et Princes : « ticket » n = n-ième de la file fixe (4e, puis 3e du tournoi).
  kings: [
    { ticket: 1, round: 8 },
    { ticket: 2, round: 9 },
    { ticket: 'finalist', round: 10 },
  ],
  princes: [
    { ticket: 1, round: 8 },
    { ticket: 2, round: 9 },
    { ticket: 'finalist', round: 10 },
  ],
  challengers: [
    { ticket: 5, round: 8 },
    { ticket: 4, round: 8 },
    { ticket: 3, round: 9 },
    { ticket: 2, round: 9 },
    { ticket: 1, round: 10 },
    { ticket: 'finalist', round: 10 },
  ],
}

const done = (m: XMatch) => m.status === 'validated' || m.status === 'unplayed'
const prefix = (e: CrownEvent) => (e === 'kings' ? 'K' : e === 'princes' ? 'P' : 'C')

export interface TicketRow {
  id: string
  points: number
  wins: number
  played: number
  rank: number
}

/** Manches à tickets : 2 rondes entre éliminés, par note proche, calculées d'avance. */
export function ticketRounds(players: Array<{ id: string; rating: number }>, event: CrownEvent, seed = Date.now()): NewXMatch[][] {
  const ordered = [...players].sort((a, b) => b.rating - a.rating)
  const draw = generateWeekDraw(
    ordered.map((p, i) => ({ id: p.id, points: 0, rank: i + 1, rating: p.rating })),
    { games: [], byes: [] },
    { random: false, optimal: true, rounds: 2, seed },
  )
  return draw.rounds.map((r) => r.pairings.map((p) => ({ white: p.white, black: p.black, event, stage: 'ticket' as const })))
}

export function ticketTable(players: string[], matches: XMatch[], event: CrownEvent, ratingOf: Map<string, number>): TicketRow[] {
  const rows = new Map(players.map((id) => [id, { id, points: 0, wins: 0, played: 0, rank: 0 }]))
  for (const m of matches) {
    if (m.event !== event || m.stage !== 'ticket' || m.status !== 'validated' || !m.result) continue
    const w = rows.get(m.white)
    const b = rows.get(m.black)
    if (!w || !b) continue
    w.played++
    b.played++
    if (m.result === 'draw') (w.points += 1), (b.points += 1)
    else {
      const win = m.result === 'white_win' ? w : b
      win.points += 3
      win.wins++
    }
  }
  const list = [...rows.values()].sort((x, y) => y.points - x.points || y.wins - x.wins || (ratingOf.get(y.id) ?? 0) - (ratingOf.get(x.id) ?? 0))
  list.forEach((r, i) => (r.rank = i + 1))
  return list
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
  eliminated: string[]
  table: TicketRow[]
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

/**
 * @param queue Rois et Princes : file fixe [4e, 3e] du tournoi de Noël (pas de manches à tickets).
 */
export function crownState(
  event: CrownEvent,
  qualified: string[],
  final: Tie,
  matches: XMatch[],
  ratingOf: Map<string, number>,
  queue?: string[],
): CrownState {
  const champion = final.winner
  const finalist = final.loser
  const eliminated = qualified.filter((id) => id !== champion && id !== finalist)
  const grouped = event !== 'challengers'
  const table = ticketTable(eliminated, matches, event, ratingOf)
  const ticketMatches = matches.filter((m) => m.event === event && m.stage === 'ticket')
  const ticketsPublished = grouped ? !!champion : ticketMatches.length > 0
  const ticketsDone = grouped
    ? !!champion && (queue?.length ?? 0) >= 2
    : ticketsPublished && ticketMatches.every(done) && new Set(ticketMatches.map((m) => m.round)).size >= TICKET_ROUNDS.length
  const tickets = grouped ? (ticketsDone ? queue!.slice(0, 2) : []) : ticketsDone ? table.slice(0, TICKETS[event]).map((r) => r.id) : []

  let holder = champion
  const steps: ChallengeStep[] = QUEUE_PLAN[event].map((plan, i) => {
    const challenger = plan.ticket === 'finalist' ? finalist : tickets[plan.ticket - 1]
    const label =
      plan.ticket === 'finalist' ? 'Finaliste battu' : grouped ? (plan.ticket === 1 ? '4e du tournoi' : '3e du tournoi') : `Ticket n°${plan.ticket}`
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
    table,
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
  /** Demie : porteur des Princes contre porteur des Challengers (10 % de la cagnotte). */
  semi: Tie
  /** Finale : vainqueur de la demie contre porteur des Rois (5 %). */
  final: Tie
  winner?: string
}

/** Choc des Couronnes du 31 : le Roi attend le vainqueur de Princes contre Challengers. */
export function clashState(kings: CrownState, princes: CrownState, challengers: CrownState, matches: XMatch[], ratingOf: Map<string, number>): Clash {
  const semi = clashPair('CLASH-SF', princes.finalHolder, challengers.finalHolder, matches, ratingOf)
  const final = clashPair('CLASH', kings.finalHolder, semi.winner, matches, ratingOf)
  return { semi, final, winner: final.winner }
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

export function crownAwards(kings: CrownState, princes: CrownState, challengers: CrownState, clash: Clash): PendingAward[] {
  const out: PendingAward[] = []
  const push = (participantId: string | undefined, code: string, note: string) => participantId && out.push({ participantId, code, note })
  push(kings.champion, 'king_of_chessir', 'Vainqueur du Tournoi des Rois')
  push(princes.champion, 'princes_champion', 'Vainqueur du Tournoi des Princes')
  push(challengers.champion, 'challengers_champion', 'Vainqueur de la Coupe des Challengers')
  for (const s of [kings, princes, challengers]) {
    const crown = s.event === 'kings' ? 'couronne des Rois' : s.event === 'princes' ? 'couronne des Princes' : 'couronne des Challengers'
    if (s.event === 'challengers') for (const t of s.tickets) push(t, 'golden_ticket', `Ticket pour la ${crown}`)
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
