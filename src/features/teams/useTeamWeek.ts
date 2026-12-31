/** La semaine des équipes telle qu'elle est publiée : les équipes, leurs échiquiers et les rencontres des 5 soirs. */
import { useEffect, useMemo, useState } from 'react'
import { useChampionship } from '../../state/championship'
import type { Team } from '../../lib/types'
import { fetchTeams } from './api'
import { buildMeetings, type Meeting } from './meetings'

export interface PublishedTeam {
  number: number
  name: string
  /** Du 1er au dernier échiquier. */
  members: string[]
}

export function useTeamWeek() {
  const { tournament, weeks, rounds, matches, byes, participants } = useChampionship()
  const week = weeks.find((w) => w.kind === 'teams') ?? null
  const [rows, setRows] = useState<Team[] | null>(null)
  const tournamentId = tournament?.id
  const weekId = week?.id

  useEffect(() => {
    if (!tournamentId || !weekId) return setRows([])
    fetchTeams(tournamentId).then(setRows, () => setRows([]))
  }, [tournamentId, weekId])

  return useMemo(() => {
    const numberOf = new Map((rows ?? []).map((t) => [t.id, t.number]))
    const teams: PublishedTeam[] = (rows ?? []).map((t) => ({
      number: t.number,
      name: t.name,
      members: participants.filter((p) => p.team_id === t.id).sort((a, b) => (a.team_rank ?? 0) - (b.team_rank ?? 0)).map((p) => p.id),
    }))
    const seat = (id: string) => {
      const p = participants.find((x) => x.id === id)
      const team = p?.team_id ? numberOf.get(p.team_id) : undefined
      return team && p?.team_rank ? { team, board: p.team_rank } : null
    }
    const weekRounds = week ? rounds.filter((r) => r.week_id === week.id) : []
    const roundIds = new Set(weekRounds.map((r) => r.id))
    const meetings: Meeting[] = week
      ? buildMeetings(
          weekRounds,
          matches.filter((m) => m.stage === 'team' && roundIds.has(m.round_id)),
          byes.filter((b) => roundIds.has(b.round_id)),
          seat,
        )
      : []
    return { loading: rows === null, week, teams, meetings, rounds: weekRounds, seat }
  }, [rows, participants, week, rounds, matches, byes])
}
