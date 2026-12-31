/**
 * Les soirs de la semaine des équipes, vus par un joueur : quel écran montrer, le score
 * en direct d'une rencontre, et les mots pour le dire. Fonctions pures, testées dans tests/teams-night.test.ts.
 */
import type { Meeting } from './meetings'
import { EMPTY_BOARD_POINTS, boardScore, homePoints, played, teamOf, type MeetingBoard } from './rules'

/** Ce que « Ce soir » montre pendant la semaine des équipes. */
export type TeamMoment =
  | 'announce' // équipes publiées, avant le premier soir
  | 'rest' // pas de rencontre ce soir
  | 'bye' // personne en face à mon échiquier
  | 'leg' // une de mes parties est à jouer ou à confirmer
  | 'board-done' // mon échiquier est décidé, la rencontre continue
  | 'meeting-done' // la rencontre est finie
  | 'week-done' // tous les soirs sont joués

const DONE = new Set(['validated', 'unplayed'])

export interface MomentInput {
  date: string
  /** Les 5 soirs (AAAA-MM-JJ), dans l'ordre. */
  nights: string[]
  /** Mes parties de ce soir. */
  myLegs: Array<{ status: string }>
  bye: boolean
  meetingFinished: boolean
  /** Toutes les rencontres du dernier soir sont finies. */
  lastNightFinished: boolean
}

export function teamMoment(i: MomentInput): TeamMoment {
  const first = i.nights[0]
  const last = i.nights[i.nights.length - 1]
  if (last && (i.date > last || (i.date === last && i.lastNightFinished))) return 'week-done'
  if (!i.nights.includes(i.date)) return first && i.date < first ? 'announce' : 'rest'
  if (i.bye) return 'bye'
  if (i.myLegs.length === 0) return 'rest'
  if (i.myLegs.some((l) => !DONE.has(l.status))) return 'leg'
  return i.meetingFinished ? 'meeting-done' : 'board-done'
}

/** Points déjà marqués sur un échiquier (parties validées), 1 – 1 s'il est vide. */
export function playedPoints(b: MeetingBoard): { home: number; away: number } {
  if (!b.home || !b.away) return { home: EMPTY_BOARD_POINTS, away: EMPTY_BOARD_POINTS }
  let home = 0
  let away = 0
  for (const l of b.legs) {
    if (!played(l)) continue
    const p = homePoints(l)
    home += p
    away += 1 - p
  }
  return { home, away }
}

/** Le score d'une rencontre en direct : ce qui est déjà joué. */
export function liveScore(m: Pick<Meeting, 'boards'>): { home: number; away: number } {
  return m.boards.reduce(
    (s, b) => {
      const p = playedPoints(b)
      return { home: s.home + p.home, away: s.away + p.away }
    },
    { home: 0, away: 0 },
  )
}

/** Qui gagne l'échiquier au général : 'home', 'away', 'tie' (3e nulle), ou null s'il n'est pas décidé. */
export function boardWinner(b: MeetingBoard): 'home' | 'away' | 'tie' | null {
  if (!b.home || !b.away) return b.home ? 'home' : b.away ? 'away' : null
  const s = boardScore(b.legs)
  if (!s) return null
  return s.home > s.away ? 'home' : s.home < s.away ? 'away' : 'tie'
}

/** Parties créées pas encore validées (la 3e n'existe qu'à 1 – 1). */
export const legsLeft = (m: Pick<Meeting, 'boards'>) =>
  m.boards.reduce((s, b) => s + b.legIds.filter((id, i) => id !== null && !b.legs[i]?.result).length, 0)

/** Parties créées dans la rencontre. */
export const legCount = (m: Pick<Meeting, 'boards'>) => m.boards.reduce((s, b) => s + b.legIds.filter((id) => id !== null).length, 0)

/** « 3,5 » : un score à la française. */
export const pts = (n: number) => String(n).replace('.', ',')

/** « la Lune », « le Néant » ; « La Lune » en début de phrase. */
export function theTeam(n: number, capital = false): string {
  const s = teamOf(n).replace(/^de la /, 'la ').replace(/^du /, 'le ').replace(/^de l’/, 'l’')
  return capital ? s.charAt(0).toUpperCase() + s.slice(1) : s
}

/** « 1er », « 2e » : le rang d'un échiquier. */
export const boardLabel = (board: number) => (board === 1 ? '1er' : `${board}e`)

/** Mon équipe dans une rencontre : son score et celui d'en face, et l'équipe adverse. */
export function sideOf(m: Meeting, team: number) {
  const home = m.home === team
  const s = m.score.finished ? m.score : { ...liveScore(m), finished: false }
  return { mine: home ? s.home : s.away, theirs: home ? s.away : s.home, opponent: home ? m.away : m.home, home }
}
