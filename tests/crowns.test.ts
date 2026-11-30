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
    expect(s.tickets).toEqual(['k4', 'k3'])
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
    const awards = crownAwards(s, { ...empty, event: 'princes' }, empty, { semi: { key: 'CLASH-SF', scoreA: 0, scoreB: 0, status: 'waiting', legs: [] }, final: { key: 'CLASH', scoreA: 0, scoreB: 0, status: 'waiting', legs: [] } } as const)
    const codes = awards.map((a) => `${a.participantId}:${a.code}`)
    expect(codes).toEqual(expect.arrayContaining(['k1:king_of_chessir', 'k4:held_the_king', 'k3:regicide', 'k1:king_returns']))
  })

  it('le champion qui garde sa couronne ne joue pas de revanche', () => {
    const ch = [1, 2, 3].map((i) => m(7 + i, i === 3 ? 'k2' : i === 1 ? 'k4' : 'k3', 'k1', 'black_win', { stage: 'challenge', tieKey: `K-CH${i}` }))
    const s = crownState('kings', kings, final, [...tickets, ...ch], ratingOf, ['k4', 'k3'])
    expect(s.revenge.needed).toBe(false)
    expect(s.finalHolder).toBe('k1')
  })

  it('Choc des Couronnes : demie Princes contre Challengers, puis le vainqueur contre le Roi', () => {
    const notes = new Map([['k1', 1500], ['p1', 1000], ['c1', 600]])
    const k = { finalHolder: 'k1' } as never
    const p = { finalHolder: 'p1' } as never
    const c = { finalHolder: 'c1' } as never
    let clash = clashState(k, p, c, [], notes)
    expect(clash.semi).toMatchObject({ key: 'CLASH-SF', a: 'p1', b: 'c1' })
    expect(clash.final.b).toBeUndefined()
    expect(clashMatch(clash.semi, () => 0.9)).toMatchObject({ white: 'c1', black: 'p1', event: 'clash', tie_key: 'CLASH-SF' })
    const semi = m(11, 'c1', 'p1', 'white_win', { event: 'clash', stage: 'clash', tieKey: 'CLASH-SF' })
    clash = clashState(k, p, c, [semi], notes)
    expect(clash.final).toMatchObject({ key: 'CLASH', a: 'k1', b: 'c1' })
    const fin = m(11, 'k1', 'c1', 'black_win', { event: 'clash', stage: 'clash', tieKey: 'CLASH' })
    expect(clashState(k, p, c, [semi, fin], notes).winner).toBe('c1')
  })

  it('Indéboulonnable : le champion résiste aux 3 défis', () => {
    const ch = [1, 2, 3].map((i) => m(7 + i, i === 3 ? 'k2' : i === 1 ? 'k4' : 'k3', 'k1', 'black_win', { stage: 'challenge', tieKey: `K-CH${i}` }))
    const s = crownState('kings', kings, final, [...tickets, ...ch], ratingOf, ['k4', 'k3'])
    const empty = { ...s, event: 'challengers' as const, champion: undefined, tickets: [], steps: [], revenge: { needed: false, done: true } }
    const codes = crownAwards(s, { ...empty, event: 'princes' }, empty, { semi: { key: 'CLASH-SF', scoreA: 0, scoreB: 0, status: 'waiting', legs: [] }, final: { key: 'CLASH', scoreA: 0, scoreB: 0, status: 'waiting', legs: [] } } as const).map((a) => `${a.participantId}:${a.code}`)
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
