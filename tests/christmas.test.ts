import { describe, expect, it } from 'vitest'
import {
  challengersCup,
  challengersSwiss,
  kingsBracket,
  qualify,
  groupCup,
  groupRounds,
  stageLabel,
  tieMatches,
  tiebreakMatch,
  type XMatch,
} from '../src/lib/christmas'

const players = Array.from({ length: 20 }, (_, i) => ({ id: `p${String(i + 1).padStart(2, '0')}`, rating: 2000 - i * 40 }))
const ratingOf = new Map(players.map((p) => [p.id, p.rating]))
let n = 0
const m = (round: number, white: string, black: string, result: XMatch['result'], extra: Partial<XMatch> = {}): XMatch => ({
  id: `m${++n}`,
  round,
  white,
  black,
  status: result ? 'validated' : 'scheduled',
  result,
  event: 'kings',
  stage: 'qf',
  leg: null,
  tieKey: null,
  ...extra,
})

describe('qualification', () => {
  it('4 Rois, 4 Princes, 12 Challengers, dans l’ordre des têtes de série', () => {
    const q = qualify([...players].reverse())
    expect(q.kings).toEqual(players.slice(0, 4).map((p) => p.id))
    expect(q.princes).toEqual(players.slice(4, 8).map((p) => p.id))
    expect(q.challengers).toHaveLength(12)
    expect(q.challengers[0]).toBe('p09')
  })
})

describe('Tournoi des Rois', () => {
  const seeds = players.slice(0, 8).map((p) => p.id)

  it('quarts 1-8, 4-5, 2-7, 3-6 ; aller : Blancs à la meilleure tête de série, retour inversé', () => {
    const b = kingsBracket(seeds, [])
    expect(b.qf.map((t) => [t.a, t.b])).toEqual([
      ['p01', 'p08'],
      ['p04', 'p05'],
      ['p02', 'p07'],
      ['p03', 'p06'],
    ])
    const legs = tieMatches(b.qf[0], 'kings', 'qf', true)
    expect(legs.map((l) => [l.white, l.black, l.leg])).toEqual([
      ['p01', 'p08', 1],
      ['p08', 'p01', 2],
    ])
  })

  it('aller-retour gagné 1,5-0,5 : qualifié ; 1-1 : partie décisive requise', () => {
    const t = 'K-QF1'
    const won = [m(1, 'p01', 'p08', 'draw', { tieKey: t, leg: 1 }), m(2, 'p08', 'p01', 'black_win', { tieKey: t, leg: 2 })]
    expect(kingsBracket(seeds, won).qf[0]).toMatchObject({ status: 'decided', winner: 'p01', scoreA: 1.5, scoreB: 0.5 })
    const level = [m(1, 'p01', 'p08', 'white_win', { tieKey: t, leg: 1 }), m(2, 'p08', 'p01', 'white_win', { tieKey: t, leg: 2 })]
    const tie = kingsBracket(seeds, level).qf[0]
    expect(tie.status).toBe('needs_tiebreak')
    const tb = tiebreakMatch(tie, 'kings', () => 0.9)!
    expect(tb).toMatchObject({ white: 'p08', black: 'p01', stage: 'tiebreak', tie_key: t })
  })

  it('partie décisive : le vainqueur passe ; si elle est nulle, la meilleure tête de série passe', () => {
    const t = 'K-QF1'
    const level = [m(1, 'p01', 'p08', 'white_win', { tieKey: t, leg: 1 }), m(2, 'p08', 'p01', 'white_win', { tieKey: t, leg: 2 })]
    const tbWin = m(2, 'p08', 'p01', 'white_win', { tieKey: t, stage: 'tiebreak' })
    expect(kingsBracket(seeds, [...level, tbWin]).qf[0]).toMatchObject({ winner: 'p08', decidedBy: 'tiebreak' })
    const tbDraw = m(2, 'p08', 'p01', 'draw', { tieKey: t, stage: 'tiebreak' })
    expect(kingsBracket(seeds, [...level, tbDraw]).qf[0]).toMatchObject({ winner: 'p01', decidedBy: 'seed' })
  })

  it('demies : vainqueurs des quarts 1 et 2, puis 3 et 4 ; finale entre les vainqueurs des demies', () => {
    const win = (key: string, a: string, b: string) => [
      m(1, a, b, 'white_win', { tieKey: key, leg: 1 }),
      m(2, b, a, 'black_win', { tieKey: key, leg: 2 }),
    ]
    const qf = [...win('K-QF1', 'p01', 'p08'), ...win('K-QF2', 'p05', 'p04'), ...win('K-QF3', 'p02', 'p07'), ...win('K-QF4', 'p03', 'p06')]
    const b = kingsBracket(seeds, qf)
    // QF2 gagné par p05 : en demie, p01 (meilleure tête de série) a les Blancs à l'aller.
    expect(b.sf.map((t) => [t.a, t.b])).toEqual([
      ['p01', 'p05'],
      ['p02', 'p03'],
    ])
    const sf = [...win('K-SF1', 'p01', 'p05'), ...win('K-SF2', 'p03', 'p02')]
    const b2 = kingsBracket(seeds, [...qf, ...sf])
    expect([b2.final.a, b2.final.b]).toEqual(['p01', 'p03'])
    const fin = m(5, 'p01', 'p03', 'black_win', { tieKey: 'K-F', stage: 'final' })
    expect(kingsBracket(seeds, [...qf, ...sf, fin]).champion).toBe('p03')
  })
})

describe('Coupe des Challengers', () => {
  const chal = players.slice(8)
  const ids = chal.map((p) => p.id)

  it('3 tours, 6 matchs chacun, sans exempt ni adversaire répété', () => {
    const rounds = challengersSwiss(chal, 3)
    expect(rounds).toHaveLength(3)
    const keys = new Set<string>()
    for (const r of rounds) {
      expect(r).toHaveLength(6)
      expect(new Set(r.flatMap((x) => [x.white, x.black])).size).toBe(12)
      for (const x of r) keys.add([x.white, x.black].sort().join())
    }
    expect(keys.size).toBe(18)
  })

  it('après 3 tours : demies 1-4 et 2-3, classement 5-6 … 11-12 ; puis finale', () => {
    // Résultats : le mieux noté gagne toujours.
    const rounds = challengersSwiss(chal, 3)
    const ms: XMatch[] = rounds.flatMap((r, i) =>
      r.map((x) => {
        const res = (ratingOf.get(x.white)! > ratingOf.get(x.black)! ? 'white_win' : 'black_win') as XMatch['result']
        return m(i + 1, x.white, x.black, res, { event: 'challengers', stage: 'swiss' })
      }),
    )
    const cup = challengersCup(ids, ms, ratingOf)
    expect(cup.swissDone).toBe(true)
    expect(cup.semis.map((t) => t.key)).toEqual(['C-SF1', 'C-SF2'])
    expect(cup.placements.map((t) => t.key)).toEqual(['C-P5', 'C-P7', 'C-P9', 'C-P11'])
    expect(cup.semis[0].a).toBe(cup.table[0].id)
    expect(cup.semis[0].b).toBe(cup.table[3].id)
    const s1 = m(4, cup.semis[0].a!, cup.semis[0].b!, 'white_win', { event: 'challengers', stage: 'semi', tieKey: 'C-SF1' })
    const s2 = m(4, cup.semis[1].a!, cup.semis[1].b!, 'black_win', { event: 'challengers', stage: 'semi', tieKey: 'C-SF2' })
    const cup2 = challengersCup(ids, [...ms, s1, s2], ratingOf)
    expect([cup2.final.a, cup2.final.b]).toEqual([cup.semis[0].a, cup.semis[1].b])
  })
})

describe('libellés', () => {
  it('quart aller, partie décisive', () => {
    expect(stageLabel({ event: 'kings', stage: 'qf', leg: 1 })).toBe('Tournoi des Rois · Quart de finale aller')
    expect(stageLabel({ event: 'challengers', stage: 'tiebreak', leg: null })).toBe('Coupe des Challengers · Partie décisive (blitz)')
    expect(stageLabel({ event: null, stage: null, leg: null })).toBeNull()
  })

  it('match de classement nul : la place revient au mieux classé, sans partie décisive', () => {
    const ch = players.slice(8).map((p) => p.id)
    const swiss = [1, 2, 3].flatMap((r) =>
      [0, 2, 4, 6, 8, 10].map((i) => m(r, ch[(i + r - 1) % 12], ch[(i + r) % 12], 'white_win', { event: 'challengers', stage: 'swiss' })),
    )
    const cup0 = challengersCup(ch, swiss, ratingOf)
    const p5 = cup0.placements[0]
    const draw = m(4, p5.a!, p5.b!, 'draw', { event: 'challengers', stage: 'placement', tieKey: p5.key })
    const cup = challengersCup(ch, [...swiss, draw], ratingOf)
    expect(cup.placements[0]).toMatchObject({ status: 'decided', winner: p5.a, decidedBy: 'rank' })
  })

  it('mini-championnat à 4 : 3 journées, chacun rencontre les 3 autres, 1 ou 2 fois les Blancs', () => {
    const seeds = ['a', 'b', 'c', 'd']
    const rounds = groupRounds(seeds, 'kings')
    expect(rounds).toHaveLength(3)
    const pairs = rounds.flat().map((x) => [x.white, x.black].sort().join('-'))
    expect(new Set(pairs).size).toBe(6)
    for (const id of seeds) expect([1, 2]).toContain(rounds.flat().filter((x) => x.white === id).length)
  })

  it('mini-championnat : classement, puis finale 1-2 et 3e place 3-4', () => {
    const seeds = ['a', 'b', 'c', 'd']
    const rr = groupRounds(seeds, 'princes').flatMap((r, i) =>
      r.map((x) => m(i + 1, x.white, x.black, x.white === 'd' || x.black === 'd' ? (x.white === 'd' ? 'white_win' : 'black_win') : 'draw', { event: 'princes', stage: 'rr', tieKey: 'P-RR' })),
    )
    const g = groupCup(seeds, rr, 'princes')
    expect(g.rrDone).toBe(true)
    expect(g.table[0].id).toBe('d')
    expect(g.final).toMatchObject({ key: 'P-F', a: 'd', b: 'a' })
    expect(g.third).toMatchObject({ key: 'P-3', a: 'b', b: 'c' })
    const fin = m(5, 'd', 'a', 'black_win', { event: 'princes', stage: 'final', tieKey: 'P-F' })
    const third = m(4, 'b', 'c', 'white_win', { event: 'princes', stage: 'third', tieKey: 'P-3' })
    expect(groupCup(seeds, [...rr, fin, third], 'princes')).toMatchObject({ champion: 'a', standing: ['a', 'd', 'b', 'c'] })
  })
})
