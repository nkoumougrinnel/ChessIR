import { describe, expect, it } from 'vitest'
import { drawSurvivalRound, rankSurvival, repartition, roundDate, type SurvivalRow } from '../src/lib/survival'
import { pairKey } from '../src/lib/pairing'

const row = (id: string, o: Partial<SurvivalRow> = {}): SurvivalRow => ({
  participant_id: id, hearts: 3, eliminated_round: null, played: 0, wins: 0, draws: 0, losses: 0, exploits: 0, rating_gain: 0, ...o,
})

describe('classement de la Survie', () => {
  it('survivants, puis éliminés au tour le plus tardif ; cœurs, victoires, note gagnée, note', () => {
    const rows = [
      row('elimT2', { hearts: 0, eliminated_round: 2 }),
      row('elimT5', { hearts: 0, eliminated_round: 5 }),
      row('h1', { hearts: 1, wins: 4 }),
      row('h3a', { hearts: 3, wins: 2, rating_gain: 10 }),
      row('h3b', { hearts: 3, wins: 2, rating_gain: 25 }),
      row('h3c', { hearts: 3, wins: 3 }),
      row('h3d', { hearts: 3, wins: 2, rating_gain: 25 }),
    ]
    const ratings = new Map([['h3b', 900], ['h3d', 1100]])
    expect(rankSurvival(rows, ratings).map((r) => r.participant_id)).toEqual(['h3c', 'h3d', 'h3b', 'h3a', 'h1', 'elimT5', 'elimT2'])
  })
})

describe('tirage d’un tour', () => {
  const alive = (spec: Array<[string, number]>) => spec.map(([id, hearts]) => ({ id, hearts }))
  const empty = { survivalPairs: [] as Array<[string, string]>, survivalByes: [] as string[], games: [] as Array<{ white: string; black: string }> }

  it('apparie à l’intérieur des groupes de cœurs ; un joueur en trop descend au groupe suivant', () => {
    const players = alive([['a', 3], ['b', 3], ['c', 3], ['d', 2], ['e', 2], ['f', 2], ['g', 1], ['h', 1]])
    const h = new Map(players.map((p) => [p.id, p.hearts]))
    for (let seed = 1; seed <= 30; seed++) {
      const d = drawSurvivalRound(players, empty, seed)
      expect(d.bye).toBeNull()
      const diffs = d.pairings.map((p) => Math.abs(h.get(p.white)! - h.get(p.black)!)).sort()
      expect(diffs).toEqual([0, 0, 0, 1]) // 3-3, le 3e « 3 cœurs » descend affronter un « 2 », 2-2, 1-1
    }
  })

  it('nombre impair : l’exempt a le moins de cœurs et ne l’est jamais deux fois', () => {
    const players = alive([['a', 3], ['b', 3], ['c', 2], ['d', 1], ['e', 1]])
    const d1 = drawSurvivalRound(players, empty, 3)
    expect(['d', 'e']).toContain(d1.bye)
    const d2 = drawSurvivalRound(players, { ...empty, survivalByes: [d1.bye!] }, 3)
    expect(d2.bye).not.toBe(d1.bye)
    expect(['d', 'e']).toContain(d2.bye)
  })

  it('évite les rematchs de la Survie quand c’est possible', () => {
    const players = alive([['a', 3], ['b', 3], ['c', 3], ['d', 3]])
    const past: Array<[string, string]> = [['a', 'b'], ['c', 'd']]
    for (let seed = 1; seed <= 20; seed++) {
      const d = drawSurvivalRound(players, { ...empty, survivalPairs: past }, seed)
      const keys = d.pairings.map((p) => pairKey(p.white, p.black))
      expect(keys).not.toContain(pairKey('a', 'b'))
      expect(keys).not.toContain(pairKey('c', 'd'))
      expect(d.rematches).toHaveLength(0)
    }
  })
})

describe('pas deux adversaires notés 300+ au-dessus le même jour', () => {
  it('celui qui en a affronté un au 1er tour n’en reçoit pas un 2e au 2e tour (si évitable)', () => {
    // « low » (500) a déjà joué un 300+ ce matin ; même groupe de cœurs que deux forts et un faible.
    const players = [
      { id: 'low', hearts: 3, rating: 500 },
      { id: 'big1', hearts: 3, rating: 1400 },
      { id: 'big2', hearts: 3, rating: 1300 },
      { id: 'small', hearts: 3, rating: 520 },
    ]
    for (let seed = 1; seed <= 30; seed++) {
      const d = drawSurvivalRound(players, { survivalPairs: [], survivalByes: [], games: [], toughToday: ['low'] }, seed)
      const opp = d.pairings.map((p) => (p.white === 'low' ? p.black : p.black === 'low' ? p.white : null)).find(Boolean)
      expect(opp).toBe('small')
      expect(d.toughDoubles).toHaveLength(0)
    }
  })

  it('si c’est inévitable, le tirage le signale', () => {
    const players = [
      { id: 'low', hearts: 3, rating: 500 },
      { id: 'big', hearts: 3, rating: 1400 },
    ]
    const d = drawSurvivalRound(players, { survivalPairs: [], survivalByes: [], games: [], toughToday: ['low'] }, 1)
    expect(d.toughDoubles).toEqual(['low'])
  })
})

describe('robustesse du tirage (pires scénarios)', () => {
  /** Vérifie qu'un tirage est complet : chaque joueur une fois, un exempt seulement si impair. */
  const check = (ids: string[], d: ReturnType<typeof drawSurvivalRound>) => {
    const seen = d.pairings.flatMap((p) => [p.white, p.black])
    if (d.bye) seen.push(d.bye)
    expect(new Set(seen).size).toBe(seen.length) // personne deux fois
    expect([...seen].sort()).toEqual([...ids].sort()) // tout le monde
    expect(d.bye === null).toBe(ids.length % 2 === 0)
    for (const p of d.pairings) expect(p.white).not.toBe(p.black)
  }

  it('2 à 24 joueurs, cœurs et notes au hasard, historique et contraintes aléatoires : toujours un tirage complet', () => {
    let rng = 12345
    const rand = () => ((rng = (rng * 1103515245 + 12345) % 2147483648) / 2147483648)
    for (let trial = 0; trial < 400; trial++) {
      const n = 2 + Math.floor(rand() * 23)
      const players = Array.from({ length: n }, (_, i) => ({ id: `x${i}`, hearts: 1 + Math.floor(rand() * 3), rating: 100 + Math.floor(rand() * 1400) }))
      const ids = players.map((p) => p.id)
      const pastPairs: Array<[string, string]> = []
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (rand() < 0.4) pastPairs.push([ids[i], ids[j]])
      const d = drawSurvivalRound(
        players,
        {
          survivalPairs: pastPairs,
          survivalByes: ids.filter(() => rand() < 0.5),
          games: pastPairs.map(([a, b]) => ({ white: a, black: b })),
          toughToday: ids.filter(() => rand() < 0.5),
        },
        trial,
      )
      check(ids, d)
    }
  })

  it('pire cas : tout le monde s’est déjà affronté, tous ont déjà été exemptés, tous ont eu un 300+ aujourd’hui', { timeout: 30_000 }, () => {
    for (const n of [2, 3, 7, 8, 15, 16, 23, 24]) {
      const players = Array.from({ length: n }, (_, i) => ({ id: `w${i}`, hearts: (i % 3) + 1, rating: 100 + i * 120 }))
      const ids = players.map((p) => p.id)
      const all: Array<[string, string]> = []
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) all.push([ids[i], ids[j]])
      const t0 = Date.now()
      const d = drawSurvivalRound(players, { survivalPairs: all, survivalByes: ids, games: [], toughToday: ids }, n)
      const ms = Date.now() - t0
      check(ids, d)
      expect(ms).toBeLessThan(5000)
    }
  })
})

describe('répartition du mercredi', () => {
  const ranking = (n: number, survivors: number) =>
    rankSurvival(
      Array.from({ length: n }, (_, i) =>
        row(`p${String(i + 1).padStart(2, '0')}`, i < survivors ? { hearts: 3, wins: n - i } : { hearts: 0, eliminated_round: 6 - Math.floor((i - survivors) / 3) }),
      ),
      new Map(),
    )

  it.each([
    [16, 8, 0],
    [20, 4, 8],
    [21, 3, 10],
    [22, 2, 12],
    [24, 0, 16],
  ])('N = %i → E = %i qualifiés d’office, B = %i au barrage', (n, e, b) => {
    const r = repartition(ranking(n, 8))
    expect(r.ok).toBe(true)
    expect(r.kings).toHaveLength(8)
    expect(r.challengers).toHaveLength(n - 8)
    expect(r.direct).toHaveLength(e)
    expect(r.barrage.flat()).toHaveLength(b)
    expect(r.direct.length + r.barrage.length).toBe(8)
  })

  it('barrage : le meilleur classé contre le moins bien classé', () => {
    const r = repartition(ranking(20, 8))
    const pool = r.challengers.slice(4)
    expect(r.barrage[0]).toEqual([pool[0], pool[7]])
    expect(r.barrage[3]).toEqual([pool[3], pool[4]])
  })

  it('plus de 8 survivants : les meilleurs sont Rois, les autres survivants en tête des Challengers', () => {
    const rk = ranking(20, 11)
    const r = repartition(rk)
    expect(r.kings).toEqual(rk.slice(0, 8).map((x) => x.participant_id))
    expect(r.challengers.slice(0, 3)).toEqual(rk.slice(8, 11).map((x) => x.participant_id))
    expect(r.rescued).toHaveLength(0)
  })

  it('moins de 8 survivants : repêchage des derniers éliminés', () => {
    const r = repartition(ranking(20, 5))
    expect(r.rescued).toHaveLength(3)
    expect(r.kings).toHaveLength(8)
  })

  it('hors de 16 à 24 joueurs : message clair, aucune règle inventée', () => {
    expect(repartition(ranking(15, 8))).toMatchObject({ ok: false, error: expect.stringMatching(/16 à 24/) })
    expect(repartition(ranking(25, 8)).ok).toBe(false)
  })
})

describe('calendrier', () => {
  it('2 tours de Survie par jour, élimination le 24 et le 25, couronnes du 26 au 31', () => {
    const s = '2026-12-21'
    expect([1, 2, 3, 4, 5, 6].map((r) => roundDate(s, r))).toEqual(['2026-12-21', '2026-12-21', '2026-12-22', '2026-12-22', '2026-12-23', '2026-12-23'])
    expect([7, 8, 9, 10].map((r) => roundDate(s, r))).toEqual(['2026-12-24', '2026-12-24', '2026-12-25', '2026-12-25'])
    expect([11, 16].map((r) => roundDate(s, r))).toEqual(['2026-12-26', '2026-12-31'])
  })
})
