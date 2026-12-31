import { describe, expect, it } from 'vitest'
import { buildMeetings } from '../src/features/teams/meetings'
import {
  SCHEDULE,
  TEAM_COUNT,
  boardScore,
  formTeams,
  generalPoints,
  meetingScore,
  teamStandings,
  teamName,
  parseTieKey,
  swapMembers,
  averageRating,
  teamOf,
  type PlayedMeeting,
  type TeamCandidate,
} from '../src/features/teams/rules'

const player = (id: string, rating: number): TeamCandidate => ({ participantId: id, rating, name: id })

describe('formTeams', () => {
  const shadows = new Map<number, TeamCandidate>(
    Array.from({ length: 12 }, (_, i) => [i + 1, player(`O${i + 1}`, 1300 - i * 50)]),
  )
  const shadowAt = (place: number) => shadows.get(place) ?? null

  it('associe l’Ombre n à l’Ombre n + 6', () => {
    const teams = formTeams(shadowAt, [])
    expect(teams).toHaveLength(TEAM_COUNT)
    expect(teams[0].members).toEqual(['O1', 'O7'])
    expect(teams[5].members).toEqual(['O6', 'O12'])
  })

  it('donne le meilleur Éveillé à l’équipe la plus faible, sans prendre un joueur d’avance', () => {
    const awakened = Array.from({ length: 7 }, (_, i) => player(`E${i + 1}`, 1000 - i * 10))
    const teams = formTeams(shadowAt, awakened)
    // Somme la plus basse : l'équipe 6 (O6 + O12) reçoit E1.
    expect(teams[5].members).toContain('E1')
    const sizes = teams.map((t) => t.members.length)
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
    expect(teams.flatMap((t) => t.members)).toHaveLength(12 + 7)
  })

  it('range chaque équipe par note décroissante (ordre des échiquiers)', () => {
    const teams = formTeams(shadowAt, [player('Fort', 2000)])
    expect(teams[5].members[0]).toBe('Fort')
  })

  it('fait sans une Ombre absente', () => {
    const teams = formTeams((p) => (p === 8 ? null : shadowAt(p)), [])
    expect(teams[1].members).toEqual(['O2'])
  })
})

describe('programme', () => {
  it('chaque équipe joue une fois chaque autre équipe, une rencontre par soir', () => {
    const seen = new Set<string>()
    for (const night of SCHEDULE) {
      const teams = night.flat()
      expect(new Set(teams).size).toBe(TEAM_COUNT)
      for (const [a, b] of night) seen.add([a, b].sort().join('-'))
    }
    expect(seen.size).toBe((TEAM_COUNT * (TEAM_COUNT - 1)) / 2)
  })
})

describe('score', () => {
  const L = (result: 'white_win' | 'black_win' | 'draw' | null, homeWhite: boolean) => ({ result, homeWhite })

  it('compte les deux parties, couleurs inversées', () => {
    expect(boardScore([L('white_win', true), L('black_win', false), null])).toEqual({ home: 2, away: 0 })
    expect(boardScore([L('black_win', false), L('draw', true), null])).toEqual({ home: 1.5, away: 0.5 })
    expect(boardScore([L('draw', true), null, null])).toBeNull()
  })

  it('à 1 – 1, la 3e partie décide ; chaque partie gagnée vaut 1', () => {
    const oneAll = [L('white_win', true), L('white_win', false)] as const
    expect(boardScore([...oneAll, null])).toBeNull()
    expect(boardScore([...oneAll, L(null, true)])).toBeNull()
    // Le moins bien noté (ici l'équipe à l'extérieur) a les Blancs et gagne.
    expect(boardScore([...oneAll, L('white_win', false)])).toEqual({ home: 1, away: 2 })
    expect(boardScore([L('draw', true), L('draw', false), L('draw', true)])).toEqual({ home: 1.5, away: 1.5 })
  })

  it('3 points au général pour qui gagne l’échiquier, 1 chacun si la 3e est nulle', () => {
    expect(generalPoints(2, null)).toBe(3)
    expect(generalPoints(1.5, null)).toBe(3)
    expect(generalPoints(0.5, null)).toBe(0)
    expect(generalPoints(1, null)).toBeNull()
    expect(generalPoints(1, 1)).toBe(3)
    expect(generalPoints(1, 0.5)).toBe(1)
    expect(generalPoints(1, 0)).toBe(0)
  })

  it('un échiquier vide compte 1 – 1, la rencontre attend les échiquiers pas décidés', () => {
    const s = meetingScore([
      { board: 1, home: 'A', away: 'B', legs: [L('white_win', true), L('black_win', false), null] },
      { board: 2, home: 'C', away: null, legs: [null, null, null] },
      { board: 3, home: 'D', away: 'E', legs: [L('draw', true), null, null] },
    ])
    expect(s).toEqual({ home: 3, away: 1, finished: false })
  })
})

describe('teamStandings', () => {
  const m = (home: number, away: number, h: number, a: number): PlayedMeeting => ({ home, away, score: { home: h, away: a, finished: true } })

  it('classe par rencontres gagnées puis points de parties', () => {
    const rows = teamStandings([m(1, 6, 5, 3), m(2, 5, 4.5, 3.5), m(3, 4, 3, 5)], () => 1000)
    expect(rows.map((r) => r.number).slice(0, 3)).toEqual([1, 4, 2])
  })

  it('départage par la confrontation directe, puis la note moyenne', () => {
    // 1 et 2 : une victoire et 8 points chacun ; 2 a battu 1.
    const rows = teamStandings([m(1, 2, 3, 5), m(1, 4, 5, 3), m(2, 5, 3, 5)], () => 1000)
    expect(rows.slice(0, 3).map((r) => r.number)).toEqual([2, 1, 5])
    const byRating = teamStandings([], (t) => t * 10)
    expect(byRating[0].number).toBe(6)
  })

  it('ignore les rencontres pas finies', () => {
    const rows = teamStandings([{ home: 1, away: 6, score: { home: 2, away: 0, finished: false } }], () => 0)
    expect(rows.every((r) => r.played === 0)).toBe(true)
  })
})

describe('noms et clés', () => {
  it('nomme l’équipe d’après le masque de son Ombre haute', () => {
    expect([1, 2, 3, 4, 5, 6].map(teamName)).toEqual(['Lune', 'Néant', 'Foudre', 'Flamme', 'Glace', 'Sang'])
  })
  it('lit la clé d’un échiquier', () => {
    expect(parseTieKey('n3-2v6-b11')).toEqual({ night: 3, home: 2, away: 6, board: 11 })
    expect(parseTieKey('autre')).toBeNull()
  })
})

describe('buildMeetings', () => {
  const rounds = [{ id: 'R1', number: 1, play_date: '2027-01-17' }]
  const leg = (id: string, white: string, black: string, n: 1 | 2 | 3, key: string, result: 'white_win' | 'draw' | null) => ({
    id, round_id: 'R1', white_id: white, black_id: black, status: result ? 'validated' : 'scheduled', result, leg: n, tie_key: key,
  })
  const seats: Record<string, { team: number; board: number }> = { X: { team: 6, board: 2 } }

  it('reconstruit les échiquiers, les vides et le score', () => {
    const meetings = buildMeetings(
      rounds,
      [leg('a', 'A', 'B', 1, 'n1-1v6-b1', 'white_win'), leg('b', 'B', 'A', 2, 'n1-1v6-b1', 'white_win'), leg('c', 'B', 'A', 3, 'n1-1v6-b1', 'draw')],
      [{ round_id: 'R1', participant_id: 'X' }],
      (id) => seats[id] ?? null,
    )
    expect(meetings).toHaveLength(1)
    const [m] = meetings
    expect([m.home, m.away]).toEqual([1, 6])
    expect(m.boards[0]).toMatchObject({
      board: 1, home: 'A', away: 'B', legIds: ['a', 'b', 'c'],
      legs: [{ result: 'white_win', homeWhite: true }, { result: 'white_win', homeWhite: false }, { result: 'draw', homeWhite: false }],
    })
    expect(m.boards[1]).toMatchObject({ board: 2, home: null, away: 'X' })
    // 1 – 1 puis 3e nulle : 1,5 – 1,5 sur l'échiquier, plus 1 – 1 pour l'échiquier vide.
    expect(m.score).toEqual({ home: 2.5, away: 2.5, finished: true })
  })
})

describe('échanger deux Éveillés', () => {
  const rating: Record<string, number> = { O1: 1300, O7: 1000, E1: 900, O2: 1250, O8: 980, E2: 500 }
  it('échange et remet les échiquiers dans l’ordre', () => {
    const teams = [{ number: 1, members: ['O1', 'O7', 'E1'] }, { number: 2, members: ['O2', 'O8', 'E2'] }]
    const out = swapMembers(teams, 'E1', 'E2', (id) => rating[id], (id) => id)
    expect(out[0].members).toEqual(['O1', 'O7', 'E2'])
    expect(out[1].members).toEqual(['O2', 'O8', 'E1'])
    expect(averageRating(out[0].members, (id) => rating[id])).toBe(933)
  })
  it('dit l’équipe avec son article', () => {
    expect(teamOf(1)).toBe('de la Lune')
    expect(teamOf(2)).toBe('du Néant')
  })
})
