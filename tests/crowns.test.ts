import { describe, expect, it } from 'vitest'
import type { Tie, XMatch } from '../src/lib/christmas'
import { challengeMatch, christmasAwards, clashMatch, clashState, crownAwards, crownState, loyalAwards, revengeMatch, ticketRounds } from '../src/lib/crowns'

const kings = Array.from({ length: 8 }, (_, i) => `k${i + 1}`)
const ratingOf = new Map(kings.map((id, i) => [id, 1500 - i * 50]))
const final: Tie = { key: 'K-F', a: 'k1', b: 'k2', scoreA: 1, scoreB: 0, status: 'decided', winner: 'k1', loser: 'k2', legs: [] }
let n = 0
const m = (round: number, white: string, black: string, result: XMatch['result'], extra: Partial<XMatch>): XMatch => ({
  id: `m${++n}`, round, white, black, status: result ? 'validated' : 'scheduled', result,
  event: 'kings', stage: 'ticket', leg: null, tieKey: null, ...extra,
})
// Manches à tickets : k3 gagne deux fois, k4 une fois, les autres perdent.
const tickets = [m(6, 'k3', 'k8', 'white_win', {}), m(6, 'k4', 'k7', 'white_win', {}), m(6, 'k5', 'k6', 'draw', {}),
  m(7, 'k3', 'k4', 'white_win', {}), m(7, 'k5', 'k8', 'draw', {}), m(7, 'k6', 'k7', 'draw', {})]

describe('Course aux Couronnes', () => {
  it('2 rondes à tickets entre les 6 éliminés, sans revoir le même adversaire', () => {
    const r = ticketRounds(kings.slice(2).map((id) => ({ id, rating: ratingOf.get(id)! })), 'kings', 1)
    expect(r).toHaveLength(2)
    expect(r.every((round) => round.length === 3)).toBe(true)
    const pairs = r.flat().map((x) => [x.white, x.black].sort().join('-'))
    expect(new Set(pairs).size).toBe(6)
  })

  it('tickets puis file : le n°2 défie en premier, le porteur ne change que sur une victoire du défieur', () => {
    let s = crownState('kings', kings, final, tickets, ratingOf, ['k4', 'k3'])
    expect(s.tickets).toEqual(['k3', 'k4'])
    expect(challengeMatch(s)).toMatchObject({ white: 'k4', black: 'k1', stage: 'challenge', tie_key: 'K-CH1' })
    // k4 fait nulle : k1 garde la couronne ; k3 gagne : il la prend.
    const ch = [m(8, 'k4', 'k1', 'draw', { stage: 'challenge', tieKey: 'K-CH1' }), m(9, 'k3', 'k1', 'white_win', { stage: 'challenge', tieKey: 'K-CH2' })]
    s = crownState('kings', kings, final, [...tickets, ...ch], ratingOf, ['k4', 'k3'])
    expect(s.holder).toBe('k3')
    expect(challengeMatch(s)).toMatchObject({ white: 'k2', black: 'k3' })
    s = crownState('kings', kings, final, [...tickets, ...ch, m(10, 'k2', 'k3', 'black_win', { stage: 'challenge', tieKey: 'K-CH3' })], ratingOf, ['k4', 'k3'])
    expect(s.challengesDone).toBe(true)
    expect(revengeMatch(s)).toMatchObject({ white: 'k1', black: 'k3', stage: 'revenge' })
    expect(s.finalHolder).toBeUndefined()
    const all = [...tickets, ...ch, m(10, 'k2', 'k3', 'black_win', { stage: 'challenge', tieKey: 'K-CH3' }), m(11, 'k1', 'k3', 'white_win', { stage: 'revenge', tieKey: 'K-REV' })]
    s = crownState('kings', kings, final, all, ratingOf, ['k4', 'k3'])
    expect(s.finalHolder).toBe('k1')
    const empty = { ...s, event: 'challengers' as const, champion: undefined, tickets: [], steps: [], revenge: { needed: false, done: true } }
    const awards = crownAwards(s, empty, { final: { key: 'CLASH', scoreA: 0, scoreB: 0, status: 'waiting', legs: [] } } as const)
    const codes = awards.map((a) => `${a.participantId}:${a.code}`)
    expect(codes).toEqual(expect.arrayContaining(['k1:king_of_chessir', 'k3:golden_ticket', 'k4:held_the_king', 'k3:regicide', 'k1:king_returns']))
  })

  it('le champion qui garde sa couronne ne joue pas de revanche', () => {
    const ch = [1, 2, 3].map((i) => m(7 + i, i === 3 ? 'k2' : i === 1 ? 'k4' : 'k3', 'k1', 'black_win', { stage: 'challenge', tieKey: `K-CH${i}` }))
    const s = crownState('kings', kings, final, [...tickets, ...ch], ratingOf, ['k4', 'k3'])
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
    const ch = [1, 2, 3].map((i) => m(7 + i, i === 3 ? 'k2' : i === 1 ? 'k4' : 'k3', 'k1', 'black_win', { stage: 'challenge', tieKey: `K-CH${i}` }))
    const s = crownState('kings', kings, final, [...tickets, ...ch], ratingOf, ['k4', 'k3'])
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

describe('Couronne des Challengers : même format que les Rois', () => {
  it('seuls les joueurs des quarts jouent les tickets (pas les perdants du barrage) ; 2 tickets ; un défi par jour', async () => {
    const { challengersBracket } = await import('../src/lib/christmas')
    const { crownPool, QUEUE_PLAN, TICKETS } = await import('../src/lib/crowns')
    // 12 Challengers : 4 qualifiés d'office (c1..c4) + barrage de 8 (c5..c12, 4 matchs).
    const seeds = Array.from({ length: 12 }, (_, i) => `c${i + 1}`)
    const empty = challengersBracket(seeds, [])
    const barrage = empty.barrage.map((t, i) =>
      m(7, t.a!, t.b!, 'white_win', { event: 'challengers', stage: 'barrage', tieKey: t.key, id: `cb${i}` }),
    )
    const cup = challengersBracket(seeds, barrage)
    const barrageLosers = cup.barrage.map((t) => t.loser!)
    const pool = crownPool(cup.qf)
    expect(pool).toHaveLength(8)
    for (const id of barrageLosers) expect(pool).not.toContain(id)

    const cfinal: Tie = { key: 'C-F', a: pool[0], b: pool[1], scoreA: 1, scoreB: 0, status: 'decided', winner: pool[0], loser: pool[1], legs: [] }
    const s = crownState('challengers', pool, cfinal, [], new Map(seeds.map((id, i) => [id, 1000 - i * 10])))
    expect(s.eliminated).toHaveLength(6)
    for (const id of barrageLosers) expect(s.eliminated).not.toContain(id)

    expect(TICKETS.challengers).toBe(2)
    expect(QUEUE_PLAN.challengers).toEqual(QUEUE_PLAN.kings)
    expect(QUEUE_PLAN.challengers.map((p) => p.round)).toEqual([13, 14, 15])
  })
})
