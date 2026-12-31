/** Mon équipe pendant la semaine des équipes : ma place, mes rencontres (ce soir, la suivante, la dernière). */
import { useChampionship } from '../../state/championship'
import { useNow } from '../../components/challenge'
import { eveningClock } from '../tonight/clock'
import type { Meeting } from './meetings'

const MINUTE = 60_000
import { useTeamWeek } from './useTeamWeek'

export function useMyTeam() {
  const week = useTeamWeek()
  const { me } = useChampionship()
  const now = useNow(MINUTE)
  const { date, minutes } = eveningClock(new Date(now))
  const seat = me ? week.seat(me.id) : null
  const team = seat?.team ?? null
  const nights = week.rounds.map((r) => r.play_date).sort()
  const mine = team ? week.meetings.filter((m) => m.home === team || m.away === team) : []
  const tonight = mine.find((m) => m.date === date) ?? null
  const next = mine.find((m) => m.date > date) ?? null
  const last = [...mine].reverse().find((m) => m.date < date) ?? null
  /** Mon échiquier dans une rencontre. */
  const boardIn = (m: Meeting) => (seat ? (m.boards.find((b) => b.board === seat.board) ?? null) : null)
  /** Mon adversaire dans une rencontre (null : échiquier vide en face). */
  const opponentIn = (m: Meeting) => {
    const b = boardIn(m)
    if (!b) return null
    return m.home === team ? b.away : b.home
  }
  const lastNight = week.meetings.filter((m) => m.date === nights[nights.length - 1])
  return {
    ...week,
    me,
    date,
    minutes,
    seat,
    team,
    nights,
    mine,
    tonight,
    next,
    last,
    boardIn,
    opponentIn,
    lastNightFinished: lastNight.length > 0 && lastNight.every((m) => m.score.finished),
  }
}
