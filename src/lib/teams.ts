/**
 * DECEMBER CROWN — phase 2 : La Guerre des Équipes (module pur, testé).
 *
 * 1. Formation des équipes par chapeaux (note Chess IR) :
 *    chapeau 1 = les N meilleurs (N = nombre d'équipes), tirés au sort entre les équipes ;
 *    chapeaux suivants : le plus fort va à l'équipe dont la somme des notes est la plus
 *    faible, le suivant à la suivante, etc. Le rang dans l'équipe = numéro du chapeau.
 *    Joueurs en surnombre : remplaçants (rang 6) de l'équipe la plus faible.
 * 2. Calendrier : chaque joueur affronte le joueur de même rang de chacune des autres
 *    équipes ; semaine A puis semaine B avec les couleurs inversées.
 * 3. Classement des équipes : rencontre = tous les duels de deux équipes sur une ronde ;
 *    l'équipe qui marque le plus de points de duel (victoire 1, nul ½) gagne la rencontre
 *    (3 pts), égalité 1 pt, défaite 0. Départage : duels gagnés, puis confrontation directe.
 */
import { createRng } from './pairing'
import type { WeekDraw } from './pairing'

export const TEAM_SIZE = 5
export const SUBSTITUTE_RANK = 6

export interface RatedPlayer {
  id: string
  rating: number
}

export interface TeamPlan {
  number: number
  name: string
  members: Array<{ id: string; rank: number }>
  /** Somme des notes des titulaires (rangs 1 à 5). */
  sum: number
}

/** Chapeaux : par note décroissante, par paquets de `teamCount`. */
export function makePots(players: RatedPlayer[], teamCount: number): RatedPlayer[][] {
  const sorted = [...players].sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id))
  const pots: RatedPlayer[][] = []
  for (let i = 0; i < Math.min(sorted.length, teamCount * TEAM_SIZE); i += teamCount) pots.push(sorted.slice(i, i + teamCount))
  return pots
}

export function formTeams(players: RatedPlayer[], options: { teamCount?: number; seed?: number } = {}): TeamPlan[] {
  const teamCount = options.teamCount ?? 4
  if (players.length < teamCount * TEAM_SIZE) {
    throw new Error(`Il faut au moins ${teamCount * TEAM_SIZE} joueurs pour ${teamCount} équipes de ${TEAM_SIZE} (actuellement ${players.length}).`)
  }
  const rng = createRng(options.seed ?? Date.now())
  const pots = makePots(players, teamCount)
  const teams: TeamPlan[] = Array.from({ length: teamCount }, (_, i) => ({ number: i + 1, name: `Équipe ${i + 1}`, members: [], sum: 0 }))

  // Chapeau 1 : tirage au sort des capitaines.
  const captains = [...pots[0]]
  for (let i = captains.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[captains[i], captains[j]] = [captains[j], captains[i]]
  }
  captains.forEach((p, i) => {
    teams[i].members.push({ id: p.id, rank: 1 })
    teams[i].sum += p.rating
  })

  // Chapeaux suivants : équilibrage glouton (le plus fort → l'équipe la plus faible).
  for (let k = 1; k < pots.length; k++) {
    const order = [...teams].sort((a, b) => a.sum - b.sum || a.number - b.number)
    pots[k].forEach((p, i) => {
      const t = order[i]
      t.members.push({ id: p.id, rank: k + 1 })
      t.sum += p.rating
    })
  }

  // Surnombre : remplaçants de l'équipe la plus faible sur le papier.
  const sorted = [...players].sort((a, b) => b.rating - a.rating || a.id.localeCompare(b.id))
  for (const extra of sorted.slice(teamCount * TEAM_SIZE)) {
    const weakest = [...teams].sort((a, b) => a.sum - b.sum)[0]
    weakest.members.push({ id: extra.id, rank: SUBSTITUTE_RANK })
  }
  return teams
}

/* ------------------------------------------------------------------ */
/* Calendrier des rencontres                                           */
/* ------------------------------------------------------------------ */

/**
 * Tournoi toutes rondes entre équipes (méthode du cercle) : pour 4 équipes,
 * 3 journées de 2 rencontres. La première équipe de chaque paire reçoit
 * (ses joueurs ont les Blancs en semaine A).
 */
export function teamRoundRobin(teamCount: number): Array<Array<[number, number]>> {
  if (teamCount % 2 !== 0) throw new Error("Nombre d'équipes pair requis")
  const ids = Array.from({ length: teamCount }, (_, i) => i)
  const days: Array<Array<[number, number]>> = []
  for (let d = 0; d < teamCount - 1; d++) {
    const day: Array<[number, number]> = []
    for (let i = 0; i < teamCount / 2; i++) {
      const a = ids[i]
      const b = ids[teamCount - 1 - i]
      // Alternance de l'équipe qui reçoit pour équilibrer les couleurs.
      day.push((d + i) % 2 === 0 ? [a, b] : [b, a])
    }
    days.push(day)
    ids.splice(1, 0, ids.pop()!) // rotation (la première équipe reste fixe)
  }
  return days
}

export interface TeamWithMembers {
  id: string
  members: Array<{ participantId: string; rank: number }>
}

/** Tirage d'une semaine « équipes » (3 rondes) ; `variant` B inverse les couleurs de A. */
export function generateTeamWeek(teams: TeamWithMembers[], variant: 'A' | 'B'): WeekDraw & { kind: 'teams' } {
  if (teams.length !== 4) throw new Error('La Guerre des Équipes se joue à 4 équipes')
  const days = teamRoundRobin(teams.length)
  const starter = (t: TeamWithMembers, rank: number) => t.members.find((m) => m.rank === rank)?.participantId
  const rounds = days.map((day, d) => ({
    round: d + 1,
    bye: null,
    pairings: day.flatMap(([h, a]) => {
      const home = teams[h]
      const away = teams[a]
      const out: Array<{ white: string; black: string }> = []
      for (let rank = 1; rank <= TEAM_SIZE; rank++) {
        const x = starter(home, rank)
        const y = starter(away, rank)
        if (!x || !y) throw new Error(`Rang ${rank} manquant dans une équipe`)
        out.push(variant === 'A' ? { white: x, black: y } : { white: y, black: x })
      }
      return out
    }),
  }))
  return { kind: 'teams', rounds, repeats: [] }
}

/* ------------------------------------------------------------------ */
/* Classement des équipes                                              */
/* ------------------------------------------------------------------ */

export interface DuelMatch {
  roundId: string
  whiteId: string
  blackId: string
  /** 'validated' : résultat officiel ; 'unplayed' : 0 pour les deux ; autre : pas encore joué. */
  status: string
  result: 'white_win' | 'black_win' | 'draw' | null
}

export interface Encounter {
  roundId: string
  teamA: string
  teamB: string
  /** Points de duel (victoire 1, nul ½). */
  scoreA: number
  scoreB: number
  /** Duels gagnés (victoires uniquement). */
  winsA: number
  winsB: number
  decided: number
  total: number
  finished: boolean
}

export interface TeamStanding {
  teamId: string
  played: number
  won: number
  drawn: number
  lost: number
  points: number
  duelsWon: number
  duelPoints: number
  rank: number
}

export function teamEncounters(matches: DuelMatch[], teamOf: Map<string, string>): Encounter[] {
  const map = new Map<string, Encounter>()
  for (const m of matches) {
    const tw = teamOf.get(m.whiteId)
    const tb = teamOf.get(m.blackId)
    if (!tw || !tb || tw === tb) continue
    const [teamA, teamB] = tw < tb ? [tw, tb] : [tb, tw]
    const key = `${m.roundId}|${teamA}|${teamB}`
    const e = map.get(key) ?? { roundId: m.roundId, teamA, teamB, scoreA: 0, scoreB: 0, winsA: 0, winsB: 0, decided: 0, total: 0, finished: false }
    e.total++
    if (m.status === 'validated' && m.result) {
      e.decided++
      const whitePts = m.result === 'white_win' ? 1 : m.result === 'draw' ? 0.5 : 0
      const wA = tw === teamA
      e.scoreA += wA ? whitePts : 1 - whitePts
      e.scoreB += wA ? 1 - whitePts : whitePts
      if (m.result !== 'draw') {
        const whiteWon = m.result === 'white_win'
        if (whiteWon === wA) e.winsA++
        else e.winsB++
      }
    } else if (m.status === 'unplayed') {
      e.decided++
    }
    map.set(key, e)
  }
  for (const e of map.values()) e.finished = e.decided === e.total
  return [...map.values()]
}

export function computeTeamStandings(teamIds: string[], encounters: Encounter[]): TeamStanding[] {
  const rows = new Map<string, TeamStanding>(
    teamIds.map((id) => [id, { teamId: id, played: 0, won: 0, drawn: 0, lost: 0, points: 0, duelsWon: 0, duelPoints: 0, rank: 0 }]),
  )
  const h2h = new Map<string, number>() // "a|b" → points de rencontre de a contre b
  for (const e of encounters) {
    const a = rows.get(e.teamA)
    const b = rows.get(e.teamB)
    if (!a || !b) continue
    a.duelPoints += e.scoreA
    b.duelPoints += e.scoreB
    a.duelsWon += e.winsA
    b.duelsWon += e.winsB
    if (!e.finished) continue
    a.played++
    b.played++
    const [pa, pb] = e.scoreA > e.scoreB ? [3, 0] : e.scoreA < e.scoreB ? [0, 3] : [1, 1]
    a.points += pa
    b.points += pb
    if (pa === 3) (a.won++, b.lost++)
    else if (pb === 3) (b.won++, a.lost++)
    else (a.drawn++, b.drawn++)
    h2h.set(`${e.teamA}|${e.teamB}`, (h2h.get(`${e.teamA}|${e.teamB}`) ?? 0) + pa)
    h2h.set(`${e.teamB}|${e.teamA}`, (h2h.get(`${e.teamB}|${e.teamA}`) ?? 0) + pb)
  }
  const list = [...rows.values()]
  const cmp = (x: TeamStanding, y: TeamStanding) =>
    y.points - x.points || y.duelsWon - x.duelsWon || (h2h.get(`${y.teamId}|${x.teamId}`) ?? 0) - (h2h.get(`${x.teamId}|${y.teamId}`) ?? 0)
  list.sort(cmp)
  list.forEach((r, i) => (r.rank = i > 0 && cmp(list[i - 1], r) === 0 ? list[i - 1].rank : i + 1))
  return list
}
