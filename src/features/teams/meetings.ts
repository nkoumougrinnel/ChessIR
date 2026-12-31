/**
 * Les rencontres de la semaine des équipes, reconstruites à partir des matchs publiés
 * (deux parties par échiquier, plus une 3e à 1 – 1, reliées par tie_key) et des échiquiers vides (exemptions).
 * Fonction pure, testée dans tests/teams.test.ts.
 */
import type { MatchResult } from '../../lib/scoring'
import { SCHEDULE, homeWhiteInFirstLeg, meetingScore, parseTieKey, type MeetingBoard, type MeetingScore } from './rules'

export interface TeamLeg {
  id: string
  round_id: string
  white_id: string
  black_id: string
  status: string
  result: MatchResult | null
  leg: number | null
  tie_key: string | null
}

export interface Meeting {
  night: number
  date: string
  home: number
  away: number
  boards: Array<MeetingBoard & { legIds: [string | null, string | null, string | null] }>
  score: MeetingScore
}

/**
 * `rounds` : les 5 soirs de la semaine des équipes, `seat(participantId)` : son équipe et son échiquier.
 * Une rencontre n'apparaît que si ses matchs existent (semaine publiée).
 */
export function buildMeetings(
  rounds: Array<{ id: string; number: number; play_date: string }>,
  legs: TeamLeg[],
  byes: Array<{ round_id: string; participant_id: string }>,
  seat: (participantId: string) => { team: number; board: number } | null,
): Meeting[] {
  const out: Meeting[] = []
  for (const round of [...rounds].sort((a, b) => a.number - b.number)) {
    const pairs = SCHEDULE[round.number - 1] ?? []
    for (const [home, away] of pairs) {
      const boards = new Map<number, Meeting['boards'][number]>()
      const slot = (board: number) => {
        if (!boards.has(board)) boards.set(board, { board, home: null, away: null, legs: [null, null, null], legIds: [null, null, null] })
        return boards.get(board)!
      }
      const mine = legs
        .map((l) => ({ l, key: l.round_id === round.id && l.tie_key ? parseTieKey(l.tie_key) : null }))
        .filter((x) => x.key && x.key.home === home && x.key.away === away)
        .sort((x, y) => (x.l.leg ?? 1) - (y.l.leg ?? 1))
      for (const { l, key } of mine) {
        const b = slot(key!.board)
        // La 1re partie fixe qui joue pour qui : l'équipe à domicile a les Blancs aux échiquiers impairs.
        if (l.leg === 1) {
          const homeWhite = homeWhiteInFirstLeg(key!.board)
          b.home = homeWhite ? l.white_id : l.black_id
          b.away = homeWhite ? l.black_id : l.white_id
        }
        const i = Math.min(Math.max((l.leg ?? 1) - 1, 0), 2)
        b.legs[i] = { result: l.status === 'validated' ? l.result : null, homeWhite: l.white_id === b.home }
        b.legIds[i] = l.id
      }
      for (const bye of byes) {
        if (bye.round_id !== round.id) continue
        const s = seat(bye.participant_id)
        if (!s || (s.team !== home && s.team !== away)) continue
        const b = slot(s.board)
        if (s.team === home) b.home = bye.participant_id
        else b.away = bye.participant_id
      }
      if (boards.size === 0) continue
      const list = [...boards.values()].sort((a, b) => a.board - b.board)
      out.push({ night: round.number, date: round.play_date, home, away, boards: list, score: meetingScore(list) })
    }
  }
  return out
}
