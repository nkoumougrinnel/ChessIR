/**
 * La semaine des équipes (lot 4) : composition, programme, score d'une rencontre
 * et classement des équipes. Fonctions pures, testées dans tests/teams.test.ts.
 * Le serveur vérifie la composition et crée les matchs ; l'app affiche ce qui en découle.
 */
import type { MatchResult } from '../../lib/scoring'
import { LAST_HIGH_PLACE, maskFor } from '../shadows/rules'

/** Toujours 6 équipes, une par Ombre haute ; leur taille, elle, varie. */
export const TEAM_COUNT = LAST_HIGH_PLACE
/** L'Ombre basse associée à l'Ombre haute n : la n + 6. */
export const LOW_OFFSET = LAST_HIGH_PLACE

/** Les 5 soirs, en jours après le dimanche 17 : dimanche, mardi, mercredi, vendredi, samedi. */
export const NIGHT_OFFSETS = [0, 2, 3, 5, 6] as const

/** Les rencontres de chaque soir (numéros d'équipe = place de leur Ombre haute). */
export const SCHEDULE: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[1, 6], [2, 5], [3, 4]],
  [[1, 5], [4, 6], [2, 3]],
  [[1, 4], [3, 5], [2, 6]],
  [[1, 3], [2, 4], [5, 6]],
  [[1, 2], [3, 6], [4, 5]],
]

/** Points de partie d'un échiquier vide : 1 – 1 (le joueur seul reçoit en plus 3 points au général). */
export const EMPTY_BOARD_POINTS = 1
/** Points au général : à qui gagne l'échiquier (en deux parties ou à la 3e), et à chacun si la 3e est nulle. */
export const TIE_WIN_POINTS = 3
export const TIE_DRAW_POINTS = 1

export interface TeamCandidate {
  participantId: string
  rating: number
  name: string
}

export interface FormedTeam {
  number: number
  /** Du 1er au dernier échiquier : par note décroissante. */
  members: string[]
}

/** Par note décroissante, puis par nom : l'ordre des échiquiers, et celui de la répartition des Éveillés. */
const byStrength = (a: TeamCandidate, b: TeamCandidate) => b.rating - a.rating || a.name.localeCompare(b.name, 'fr')

/**
 * Les 6 équipes : l'Ombre n avec l'Ombre n + 6, puis chaque Éveillé, du mieux noté au moins bien noté,
 * va à l'équipe la plus faible (somme des notes la plus basse) parmi celles qui ont le moins de joueurs.
 * À égalité, l'équipe de l'Ombre la moins bien placée passe d'abord.
 * `shadowAt(place)` : le joueur qui porte ce masque, s'il joue la semaine (sinon null).
 */
export function formTeams(shadowAt: (place: number) => TeamCandidate | null, awakened: TeamCandidate[]): FormedTeam[] {
  const teams = Array.from({ length: TEAM_COUNT }, (_, i) => {
    const n = i + 1
    return { number: n, players: [shadowAt(n), shadowAt(n + LOW_OFFSET)].filter((p): p is TeamCandidate => p !== null) }
  })
  const sum = (t: (typeof teams)[number]) => t.players.reduce((s, p) => s + p.rating, 0)
  for (const player of [...awakened].sort(byStrength)) {
    const target = [...teams].sort((a, b) => a.players.length - b.players.length || sum(a) - sum(b) || b.number - a.number)[0]
    target.players.push(player)
  }
  return teams.map((t) => ({ number: t.number, members: [...t.players].sort(byStrength).map((p) => p.participantId) }))
}

/** Aux échiquiers impairs, l'équipe citée en premier a les Blancs à la 1re partie ; la 2de inverse les couleurs. */
export const homeWhiteInFirstLeg = (board: number) => board % 2 === 1

/** Une partie d'un échiquier : son résultat (null tant qu'elle n'est pas validée), et la couleur de l'équipe à domicile. */
export interface BoardLeg {
  result: MatchResult | null
  homeWhite: boolean
}

/** Points d'une partie pour l'équipe à domicile : 1, ½ ou 0. */
export const homePoints = (l: BoardLeg & { result: MatchResult }) => {
  const white = l.result === 'white_win' ? 1 : l.result === 'draw' ? 0.5 : 0
  return l.homeWhite ? white : 1 - white
}
export const played = (l: BoardLeg | null): l is BoardLeg & { result: MatchResult } => !!l?.result

/**
 * Un échiquier : les deux parties, puis la 3e si elles finissent à 1 – 1 (null si elle n'existe pas).
 * Score de chaque équipe (chaque partie gagnée vaut 1, la 3e aussi), ou null tant que l'échiquier n'est pas décidé.
 */
export function boardScore(legs: [BoardLeg | null, BoardLeg | null, BoardLeg | null]): { home: number; away: number } | null {
  const [first, second, third] = legs
  if (!played(first) || !played(second)) return null
  const two = homePoints(first) + homePoints(second)
  if (two !== 1) return { home: two, away: 2 - two }
  if (!played(third)) return null
  const last = homePoints(third)
  return { home: 1 + last, away: 2 - last }
}

/**
 * Points au général pour un joueur : 3 s'il domine les deux parties, sinon (1 – 1) selon la 3e :
 * 3 s'il la gagne, 1 si elle est nulle, 0 s'il la perd ; null tant qu'elle n'est pas jouée.
 */
export function generalPoints(two: number, third: number | null): number | null {
  if (two !== 1) return two > 1 ? TIE_WIN_POINTS : 0
  if (third === null) return null
  return third === 1 ? TIE_WIN_POINTS : third === 0.5 ? TIE_DRAW_POINTS : 0
}

export interface MeetingBoard {
  board: number
  /** null : pas de joueur à cet échiquier dans cette équipe. */
  home: string | null
  away: string | null
  /** La 1re partie, la 2de, la 3e (null si elle n'existe pas). */
  legs: [BoardLeg | null, BoardLeg | null, BoardLeg | null]
}

export interface MeetingScore {
  home: number
  away: number
  /** Tous les échiquiers sont joués et validés. */
  finished: boolean
}

/** Score d'une rencontre : échiquiers décidés, plus 1 – 1 pour chaque échiquier vide. */
export function meetingScore(boards: MeetingBoard[]): MeetingScore {
  let home = 0
  let away = 0
  let finished = true
  for (const b of boards) {
    if (!b.home || !b.away) {
      home += EMPTY_BOARD_POINTS
      away += EMPTY_BOARD_POINTS
      continue
    }
    const s = boardScore(b.legs)
    if (!s) {
      finished = false
      continue
    }
    home += s.home
    away += s.away
  }
  return { home, away, finished }
}

export interface PlayedMeeting {
  home: number
  away: number
  score: MeetingScore
}

export interface TeamRow {
  number: number
  played: number
  won: number
  gamePoints: number
  rank: number
}

/**
 * Classement des équipes sur les rencontres terminées : rencontres gagnées, puis points de parties,
 * puis la confrontation directe entre équipes à égalité, puis la note moyenne.
 */
export function teamStandings(meetings: PlayedMeeting[], averageRating: (team: number) => number): TeamRow[] {
  const rows = new Map<number, TeamRow>(
    Array.from({ length: TEAM_COUNT }, (_, i) => [i + 1, { number: i + 1, played: 0, won: 0, gamePoints: 0, rank: 0 }]),
  )
  const done = meetings.filter((m) => m.score.finished)
  for (const m of done) {
    const h = rows.get(m.home)!
    const a = rows.get(m.away)!
    h.played += 1
    a.played += 1
    h.gamePoints += m.score.home
    a.gamePoints += m.score.away
    if (m.score.home > m.score.away) h.won += 1
    if (m.score.away > m.score.home) a.won += 1
  }
  // Confrontation directe : victoires dans les rencontres entre équipes du même groupe d'égalité.
  const headToHead = (team: number, group: number[]) =>
    done.filter((m) => (m.home === team && group.includes(m.away)) || (m.away === team && group.includes(m.home)))
      .filter((m) => (m.home === team ? m.score.home > m.score.away : m.score.away > m.score.home)).length
  const level = (r: TeamRow) => `${r.won}|${r.gamePoints}`
  const all = [...rows.values()]
  const groupOf = (r: TeamRow) => all.filter((x) => level(x) === level(r)).map((x) => x.number)
  const sorted = all.sort(
    (a, b) =>
      b.won - a.won ||
      b.gamePoints - a.gamePoints ||
      headToHead(b.number, groupOf(b)) - headToHead(a.number, groupOf(a)) ||
      averageRating(b.number) - averageRating(a.number) ||
      a.number - b.number,
  )
  sorted.forEach((r, i) => (r.rank = i + 1))
  return sorted
}

/** « Néant » : le nom de l'équipe, celui du masque de son Ombre haute (comme team_name côté serveur). */
export function teamName(number: number): string {
  return maskFor(number).name.replace(/^Ombre (de la |du |de l’)/, '')
}

/** « n1-2v5-b3 » (posé par le serveur) : soir 1, équipe 2 contre 5, échiquier 3. */
export function parseTieKey(key: string): { night: number; home: number; away: number; board: number } | null {
  const m = /^n(\d)-(\d)v(\d)-b(\d+)$/.exec(key)
  return m ? { night: +m[1], home: +m[2], away: +m[3], board: +m[4] } : null
}

/** « de la Lune », « du Néant » : pour « Équipe de la Lune », « Tu joues pour le Néant » se dit avec teamName. */
export function teamOf(number: number): string {
  return maskFor(number).name.replace(/^Ombre /, '')
}

/**
 * Échanger deux Éveillés de deux équipes (maquette EchangerEquipe), puis remettre chaque équipe
 * par note décroissante. Les Ombres ne changent jamais d'équipe : c'est à l'appelant de ne proposer qu'eux.
 */
export function swapMembers(teams: FormedTeam[], a: string, b: string, ratingOf: (id: string) => number, nameOf: (id: string) => string): FormedTeam[] {
  const order = (ids: string[]) =>
    [...ids].sort((x, y) => byStrength({ participantId: x, rating: ratingOf(x), name: nameOf(x) }, { participantId: y, rating: ratingOf(y), name: nameOf(y) }))
  return teams.map((t) => ({ number: t.number, members: order(t.members.map((m) => (m === a ? b : m === b ? a : m))) }))
}

/** Note moyenne d'une équipe, arrondie (affichée sur Former les équipes, et dernier départage). */
export function averageRating(members: string[], ratingOf: (id: string) => number): number {
  return members.length === 0 ? 0 : Math.round(members.reduce((s, m) => s + ratingOf(m), 0) / members.length)
}
