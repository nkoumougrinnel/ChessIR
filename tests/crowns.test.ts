import { describe, expect, it } from 'vitest'
import type { Tie, XMatch } from '../src/lib/christmas'
import { knockout8 } from '../src/lib/christmas'
import {
  challengeMatch,
  christmasAwards,
  clashMatch,
  clashState,
  crownAwards,
  crownState,
  loyalAwards,
  nextTicketDuels,
  QUEUE_PLAN,
  revengeMatch,
  TICKETS,
} from '../src/lib/crowns'

const kings = Array.from({ length: 8 }, (_, i) => `k${i + 1}`)
/** Têtes de série de Noël : k1 = n°1 … k8 = n°8. */
const seedOf = new Map(kings.map((id, i) => [id, i + 1]))
const final: Tie = { key: 'K-F', a: 'k1', b: 'k2', scoreA: 1, scoreB: 0, status: 'decided', winner: 'k1', loser: 'k2', legs: [] }
let n = 0
const m = (round: number, white: string, black: string, result: XMatch['result'], extra: Partial<XMatch>): XMatch => ({
  id: `m${++n}`, round, white, black, status: result ? 'validated' : 'scheduled', result,
  event: 'kings', stage: 'ticket', leg: null, tieKey: null, ...extra,
})
// Tableau des Rois : les favoris gagnent. Perdants des quarts k5..k8, des demies k4 et k3 ; k1 bat k2 en finale.
const ko = [
  m(7, 'k1', 'k8', 'white_win', { stage: 'qf', tieKey: 'K-QF1' }),
  m(7, 'k4', 'k5', 'white_win', { stage: 'qf', tieKey: 'K-QF2' }),
  m(7, 'k3', 'k6', 'white_win', { stage: 'qf', tieKey: 'K-QF3' }),
  m(7, 'k2', 'k7', 'white_win', { stage: 'qf', tieKey: 'K-QF4' }),
  m(8, 'k1', 'k4', 'white_win', { stage: 'sf', tieKey: 'K-SF1' }),
  m(8, 'k2', 'k3', 'white_win', { stage: 'sf', tieKey: 'K-SF2' }),
  m(10, 'k1', 'k2', 'white_win', { stage: 'final', tieKey: 'K-F' }),
]
const state = (matches: XMatch[]) => crownState('kings', knockout8('K', kings, matches), matches, seedOf)
// Samedi : k8 bat k5 ; k6–k7 nulle, départage nul, puis k7 gagne le 2e départage.
const sat = [
  m(11, 'k5', 'k8', 'black_win', { tieKey: 'K-T1' }),
  m(11, 'k6', 'k7', 'draw', { tieKey: 'K-T2' }),
  m(11, 'k7', 'k6', 'draw', { stage: 'tiebreak', tieKey: 'K-T2' }),
  m(11, 'k6', 'k7', 'black_win', { stage: 'tiebreak', tieKey: 'K-T2' }),
]
// Dimanche : k3 (perdant de demie le mieux classé) bat k8 ; k7 bat k4.
const sun = [m(12, 'k3', 'k8', 'white_win', { tieKey: 'K-T3' }), m(12, 'k4', 'k7', 'black_win', { tieKey: 'K-T4' })]
const tickets = [...ko, ...sat, ...sun]

describe('Course aux Couronnes : duels pour un ticket', () => {
  it('samedi : les 4 perdants des quarts, meilleur contre moins bon et 2e contre 3e', () => {
    const s = state(ko)
    expect(s.eliminated.sort()).toEqual(['k3', 'k4', 'k5', 'k6', 'k7', 'k8'])
    expect(s.duels.sat.map((t) => [t.a, t.b])).toEqual([['k5', 'k8'], ['k6', 'k7']])
    const next = nextTicketDuels(s)
    expect(next?.round).toBe(11)
    expect(next?.matches).toEqual([
      { white: 'k5', black: 'k8', event: 'kings', stage: 'ticket', tie_key: 'K-T1' },
      { white: 'k6', black: 'k7', event: 'kings', stage: 'ticket', tie_key: 'K-T2' },
    ])
    expect(s.eliminated).not.toContain('k2') // le finaliste garde son ticket direct
  })

  it('nulle → départage, et un départage nul en appelle un autre jusqu’à un vainqueur', () => {
    const drawOnly = state([...ko, sat[0], sat[1]])
    expect(drawOnly.duels.sat[1].status).toBe('needs_tiebreak')
    expect(nextTicketDuels(drawOnly)).toBeNull() // dimanche bloqué tant que le samedi n'est pas décidé
    const tbDraw = state([...ko, sat[0], sat[1], sat[2]])
    expect(tbDraw.duels.sat[1].status).toBe('needs_tiebreak') // pas de passage à la tête de série
    const decided = state([...ko, ...sat])
    expect(decided.duels.sat[1]).toMatchObject({ status: 'decided', winner: 'k7', decidedBy: 'tiebreak' })
  })

  it('dimanche : le perdant de demie le mieux classé contre le gagnant du samedi le moins bien classé ; tickets', () => {
    const s = state([...ko, ...sat])
    expect(s.duels.sun.map((t) => [t.a, t.b])).toEqual([['k3', 'k8'], ['k4', 'k7']])
    expect(nextTicketDuels(s)?.round).toBe(12)
    expect(s.ticketsDone).toBe(false)
    const done = state(tickets)
    expect(done.ticketsDone).toBe(true)
    expect(done.tickets).toEqual(['k3', 'k7']) // ticket n°1 = le mieux classé
    expect(TICKETS.kings).toBe(2)
    expect(QUEUE_PLAN.challengers).toEqual(QUEUE_PLAN.kings)
  })

  it('tickets puis file : le n°2 défie en premier, le porteur ne change que sur une victoire du défieur', () => {
    let s = state(tickets)
    expect(challengeMatch(s)).toMatchObject({ white: 'k7', black: 'k1', stage: 'challenge', tie_key: 'K-CH1' })
    // k7 fait nulle : k1 garde la couronne ; k3 gagne : il la prend.
    const ch = [m(13, 'k7', 'k1', 'draw', { stage: 'challenge', tieKey: 'K-CH1' }), m(14, 'k3', 'k1', 'white_win', { stage: 'challenge', tieKey: 'K-CH2' })]
    s = state([...tickets, ...ch])
    expect(s.holder).toBe('k3')
    expect(challengeMatch(s)).toMatchObject({ white: 'k2', black: 'k3' })
    s = state([...tickets, ...ch, m(15, 'k2', 'k3', 'black_win', { stage: 'challenge', tieKey: 'K-CH3' })])
    expect(s.challengesDone).toBe(true)
    expect(revengeMatch(s)).toMatchObject({ white: 'k1', black: 'k3', stage: 'revenge' })
    expect(s.finalHolder).toBeUndefined()
    const all = [...tickets, ...ch, m(15, 'k2', 'k3', 'black_win', { stage: 'challenge', tieKey: 'K-CH3' }), m(16, 'k1', 'k3', 'white_win', { stage: 'revenge', tieKey: 'K-REV' })]
    s = state(all)
    expect(s.finalHolder).toBe('k1')
    const empty = { ...s, event: 'challengers' as const, champion: undefined, tickets: [], steps: [], revenge: { needed: false, done: true } }
    const awards = crownAwards(s, empty, { final: { key: 'CLASH', scoreA: 0, scoreB: 0, status: 'waiting', legs: [] } } as const)
    const codes = awards.map((a) => `${a.participantId}:${a.code}`)
    expect(codes).toEqual(expect.arrayContaining(['k1:king_of_chessir', 'k3:golden_ticket', 'k7:golden_ticket', 'k7:held_the_king', 'k3:regicide', 'k1:king_returns']))
  })

  it('le champion qui garde sa couronne ne joue pas de revanche', () => {
    const ch = [1, 2, 3].map((i) => m(12 + i, i === 3 ? 'k2' : i === 1 ? 'k7' : 'k3', 'k1', 'black_win', { stage: 'challenge', tieKey: `K-CH${i}` }))
    const s = state([...tickets, ...ch])
    expect(s.revenge.needed).toBe(false)
    expect(s.finalHolder).toBe('k1')
  })

  it('Choc des Couronnes : porteur des Rois contre porteur des Challengers, couleurs au sort', () => {
    const notes = new Map([['k1', 1500], ['c1', 600]])
    const k = { finalHolder: 'k1' } as never
    const c = { finalHolder: 'c1' } as never
    const clash = clashState(k, c, [], notes)
    expect(clash.final).toMatchObject({ key: 'CLASH', a: 'k1', b: 'c1' })
    expect(clashMatch(clash.final, () => 0.9)).toMatchObject({ white: 'c1', black: 'k1', event: 'clash', tie_key: 'CLASH' })
    const fin = m(16, 'c1', 'k1', 'white_win', { event: 'clash', stage: 'clash', tieKey: 'CLASH' })
    expect(clashState(k, c, [fin], notes).winner).toBe('c1')
  })

  it('Indéboulonnable : le champion résiste aux 3 défis', () => {
    const ch = [1, 2, 3].map((i) => m(12 + i, i === 3 ? 'k2' : i === 1 ? 'k7' : 'k3', 'k1', 'black_win', { stage: 'challenge', tieKey: `K-CH${i}` }))
    const s = state([...tickets, ...ch])
    const empty = { ...s, event: 'challengers' as const, champion: undefined, tickets: [], steps: [], revenge: { needed: false, done: true } }
    const codes = crownAwards(s, empty, { final: { key: 'CLASH', scoreA: 0, scoreB: 0, status: 'waiting', legs: [] } } as const).map((a) => `${a.participantId}:${a.code}`)
    expect(codes).toContain('k1:unshakeable')
  })

  it('Noël : finalistes du 25 et outsider qui élimine une meilleure tête de série', () => {
    const leg = m(5, 'k1', 'k2', 'white_win', { stage: 'final', tieKey: 'K-F' })
    const qf: Tie = { key: 'K-QF2', a: 'k4', b: 'k5', scoreA: 0, scoreB: 2, status: 'decided', winner: 'k5', loser: 'k4', legs: [] }
    const codes = christmasAwards([{ ...final, legs: [leg] }, { key: 'C-F', scoreA: 0, scoreB: 0, status: 'waiting', legs: [] }], [qf]).map(
      (a) => `${a.participantId}:${a.code}`,
    )
    expect(codes).toEqual(['k1:finalist_25', 'k2:finalist_25', 'k5:xmas_outsider'])
  })

  it('Fidèle au poste : aucun forfait', () => {
    const ms = [
      { white: 'a', black: 'b', status: 'validated' },
      { white: 'a', black: 'c', status: 'unplayed' },
    ]
    expect(loyalAwards(ms, ['a', 'b', 'c', 'd']).map((x) => x.participantId)).toEqual(['b'])
  })
})


describe('Couronne des Challengers : même mini-tableau', () => {
  it('les perdants du barrage ne jouent pas les duels ; samedi entre les perdants des quarts', async () => {
    const { challengersBracket } = await import('../src/lib/christmas')
    // 12 Challengers : 4 qualifiés d'office (c1..c4) + barrage de 8 (c5..c12).
    const seeds = Array.from({ length: 12 }, (_, i) => `c${i + 1}`)
    const cSeed = new Map(seeds.map((id, i) => [id, i + 1]))
    const C = (round: number, w: string, b: string, stage: XMatch['stage'], key: string) =>
      m(round, w, b, 'white_win', { event: 'challengers', stage, tieKey: key })
    const barrage = challengersBracket(seeds, []).barrage.map((t) => C(7, t.a!, t.b!, 'barrage', t.key))
    const qf = challengersBracket(seeds, barrage).qf.map((t) => C(8, t.a!, t.b!, 'qf', t.key))
    const cup = challengersBracket(seeds, [...barrage, ...qf])
    const barrageLosers = cup.barrage.map((t) => t.loser!)
    const s = crownState('challengers', cup, [...barrage, ...qf], cSeed)
    const satPlayers = s.duels.sat.flatMap((t) => [t.a, t.b])
    expect(satPlayers).toHaveLength(4)
    for (const id of barrageLosers) expect(satPlayers).not.toContain(id)
    expect(s.duels.sat.map((t) => [t.a, t.b])).toEqual([
      [satPlayers[0], satPlayers[1]],
      [satPlayers[2], satPlayers[3]],
    ])
    // Meilleur contre moins bon : le 1er duel oppose la meilleure et la moins bonne tête de série des quatre.
    const sorted = [...satPlayers].sort((x, y) => cSeed.get(x!)! - cSeed.get(y!)!)
    expect([s.duels.sat[0].a, s.duels.sat[0].b]).toEqual([sorted[0], sorted[3]])
    expect(nextTicketDuels(s)?.matches.every((x) => x.event === 'challengers' && x.stage === 'ticket')).toBe(true)
  })
})
