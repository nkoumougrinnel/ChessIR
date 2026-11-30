import { describe, expect, it } from 'vitest'
import { computeTeamStandings, formTeams, generateTeamWeek, makePots, teamEncounters, teamRoundRobin, type DuelMatch } from '../src/lib/teams'

// 20 joueurs : notes 2000, 1950, … 1050.
const players = Array.from({ length: 20 }, (_, i) => ({ id: `p${String(i).padStart(2, '0')}`, rating: 2000 - i * 50 }))

describe('formation des équipes par chapeaux', () => {
  it('5 chapeaux de 4, par note décroissante', () => {
    const pots = makePots(players, 4)
    expect(pots).toHaveLength(5)
    expect(pots[0].map((p) => p.rating)).toEqual([2000, 1950, 1900, 1850])
    expect(pots[4].map((p) => p.rating)).toEqual([1200, 1150, 1100, 1050])
  })

  it('4 équipes de 5, un joueur de chaque chapeau, rang = chapeau', () => {
    const teams = formTeams(players, { seed: 1 })
    expect(teams).toHaveLength(4)
    for (const t of teams) {
      expect(t.members.map((m) => m.rank)).toEqual([1, 2, 3, 4, 5])
    }
    const all = teams.flatMap((t) => t.members.map((m) => m.id))
    expect(new Set(all).size).toBe(20)
  })

  it('le chapeau 1 est tiré au sort (la graine change la répartition)', () => {
    const captains = (seed: number) => formTeams(players, { seed }).map((t) => t.members[0].id).join()
    const variants = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(captains))
    expect(variants.size).toBeGreaterThan(1)
  })

  it('équilibrage : les sommes de notes restent proches', () => {
    for (const seed of [1, 2, 3, 42]) {
      const sums = formTeams(players, { seed }).map((t) => t.sum)
      expect(Math.max(...sums) - Math.min(...sums)).toBeLessThanOrEqual(150)
    }
  })

  it('21e joueur : remplaçant (rang 6) de l’équipe la plus faible', () => {
    const teams = formTeams([...players, { id: 'extra', rating: 900 }], { seed: 3 })
    const withSub = teams.filter((t) => t.members.some((m) => m.rank === 6))
    expect(withSub).toHaveLength(1)
    const weakest = [...teams].sort((a, b) => a.sum - b.sum)[0]
    expect(withSub[0].number).toBe(weakest.number)
  })

  it('moins de 20 joueurs : refus explicite', () => {
    expect(() => formTeams(players.slice(0, 19))).toThrow(/au moins 20/)
  })
})

describe('calendrier de la Guerre des Équipes', () => {
  it('toutes rondes : chaque équipe rencontre les 3 autres une fois en 3 journées', () => {
    const days = teamRoundRobin(4)
    expect(days).toHaveLength(3)
    const pairs = days.flat().map(([a, b]) => [a, b].sort().join('-'))
    expect(new Set(pairs).size).toBe(6)
    for (const day of days) expect(new Set(day.flat()).size).toBe(4)
  })

  const plans = formTeams(players, { seed: 9 })
  const teams = plans.map((t) => ({ id: `T${t.number}`, members: t.members.map((m) => ({ participantId: m.id, rank: m.rank })) }))
  const teamOf = new Map(teams.flatMap((t) => t.members.map((m) => [m.participantId, t.id] as const)))
  const rankOf = new Map(teams.flatMap((t) => t.members.map((m) => [m.participantId, m.rank] as const)))
  const A = generateTeamWeek(teams, 'A')
  const B = generateTeamWeek(teams, 'B')

  it('chaque ronde : 10 duels, tout le monde joue une fois, même rang, jamais deux coéquipiers', () => {
    for (const r of A.rounds) {
      expect(r.pairings).toHaveLength(10)
      expect(new Set(r.pairings.flatMap((p) => [p.white, p.black])).size).toBe(20)
      for (const p of r.pairings) {
        expect(rankOf.get(p.white)).toBe(rankOf.get(p.black))
        expect(teamOf.get(p.white)).not.toBe(teamOf.get(p.black))
      }
    }
  })

  it('sur la semaine, chacun affronte le joueur de même rang des 3 autres équipes', () => {
    const opponents = new Map<string, Set<string>>()
    for (const p of A.rounds.flatMap((r) => r.pairings)) {
      opponents.set(p.white, (opponents.get(p.white) ?? new Set()).add(p.black))
      opponents.set(p.black, (opponents.get(p.black) ?? new Set()).add(p.white))
    }
    for (const set of opponents.values()) expect(set.size).toBe(3)
  })

  it('semaine B : mêmes rencontres, couleurs inversées', () => {
    A.rounds.forEach((r, i) => {
      const flipped = B.rounds[i].pairings.map((p) => `${p.black}>${p.white}`).sort()
      expect(flipped).toEqual(r.pairings.map((p) => `${p.white}>${p.black}`).sort())
    })
  })

  it('sur les deux semaines, chacun a 3 fois les Blancs et 3 fois les Noirs', () => {
    const whites = new Map<string, number>()
    for (const p of [...A.rounds, ...B.rounds].flatMap((r) => r.pairings)) whites.set(p.white, (whites.get(p.white) ?? 0) + 1)
    for (const id of teamOf.keys()) expect(whites.get(id)).toBe(3)
  })
})

describe('classement des équipes', () => {
  const teamOf = new Map([
    ['a1', 'A'], ['a2', 'A'], ['a3', 'A'],
    ['b1', 'B'], ['b2', 'B'], ['b3', 'B'],
    ['c1', 'C'], ['c2', 'C'], ['c3', 'C'],
  ])
  const m = (roundId: string, w: string, b: string, result: DuelMatch['result'], status = 'validated'): DuelMatch => ({
    roundId, whiteId: w, blackId: b, status, result,
  })

  it('rencontre gagnée 2,5-0,5 : 3 points ; égalité : 1 point chacun', () => {
    const matches = [
      m('r1', 'a1', 'b1', 'white_win'), m('r1', 'a2', 'b2', 'draw'), m('r1', 'b3', 'a3', 'black_win'),
      m('r2', 'a1', 'c1', 'white_win'), m('r2', 'c2', 'a2', 'white_win'), m('r2', 'a3', 'c3', 'draw'),
    ]
    const enc = teamEncounters(matches, teamOf)
    const st = computeTeamStandings(['A', 'B', 'C'], enc)
    const A = st.find((r) => r.teamId === 'A')!
    expect(A).toMatchObject({ played: 2, won: 1, drawn: 1, lost: 0, points: 4, duelsWon: 3 })
    expect(st[0].teamId).toBe('A')
  })

  it("une rencontre pas encore terminée ne rapporte pas de points", () => {
    const matches = [m('r1', 'a1', 'b1', 'white_win'), m('r1', 'a2', 'b2', null, 'scheduled')]
    const st = computeTeamStandings(['A', 'B'], teamEncounters(matches, teamOf))
    expect(st.every((r) => r.points === 0 && r.played === 0)).toBe(true)
  })

  it('match non joué : 0 point de duel pour les deux, la rencontre peut se conclure', () => {
    const matches = [m('r1', 'a1', 'b1', 'white_win'), m('r1', 'a2', 'b2', null, 'unplayed')]
    const st = computeTeamStandings(['A', 'B'], teamEncounters(matches, teamOf))
    expect(st.find((r) => r.teamId === 'A')!.points).toBe(3)
  })

  it('départage par duels gagnés puis confrontation directe', () => {
    // A et B ont 3 pts chacun ; A a battu B directement.
    const matches = [
      m('r1', 'a1', 'b1', 'white_win'),
      m('r2', 'b1', 'c1', 'white_win'),
      m('r3', 'c1', 'a1', 'draw'), m('r3', 'c2', 'a2', 'draw'),
    ]
    const st = computeTeamStandings(['A', 'B', 'C'], teamEncounters(matches, teamOf))
    expect(st.map((r) => r.teamId).slice(0, 2)).toEqual(['A', 'B'])
  })
})
