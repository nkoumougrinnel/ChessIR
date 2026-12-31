/** La semaine des équipes telle qu'elle est publiée : les équipes, leurs échiquiers et les rencontres des 5 soirs. */
import { useEffect, useMemo, useState } from 'react'
import { useChampionship } from '../../state/championship'
import type { Team } from '../../lib/types'
import { fetchTeams } from './api'
import { buildMeetings, type Meeting } from './meetings'
import { averageRating, NIGHT_OFFSETS, teamStandings } from './rules'

export interface PublishedTeam {
  number: number
  name: string
  /** Du 1er au dernier échiquier. */
  members: string[]
}

/** Les équipes déjà lues, partagées entre les écrans (elles ne changent plus une fois publiées). */
const cache = new Map<string, Team[]>()

export function useTeamWeek() {
  const { tournament, weeks, rounds, matches, byes, participants } = useChampionship()
  const week = weeks.find((w) => w.kind === 'teams') ?? null
  const tournamentId = tournament?.id
  const weekId = week?.id
  const key = `${tournamentId}|${weekId}`
  const [rows, setRows] = useState<Team[] | null>(() => cache.get(key) ?? null)

  useEffect(() => {
    if (!tournamentId || !weekId) return setRows([])
    setRows(cache.get(key) ?? null)
    fetchTeams(tournamentId).then(
      (r) => {
        cache.set(key, r)
        setRows(r)
      },
      () => setRows(cache.get(key) ?? []),
    )
  }, [tournamentId, weekId, key])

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
    // Les 5 soirs des équipes (un duel de fin de saison peut ajouter un soir à la semaine).
    const weekRounds = week ? rounds.filter((r) => r.week_id === week.id && r.number <= NIGHT_OFFSETS.length) : []
    const roundIds = new Set(weekRounds.map((r) => r.id))
    const meetings: Meeting[] = week
      ? buildMeetings(
          weekRounds,
          matches.filter((m) => m.stage === 'team' && roundIds.has(m.round_id)),
          byes.filter((b) => roundIds.has(b.round_id)),
          seat,
        )
      : []
    const ratingOf = (id: string) => participants.find((p) => p.id === id)?.rating ?? 0
    const standings = teamStandings(meetings, (n) => averageRating(teams.find((t) => t.number === n)?.members ?? [], ratingOf))
    // Soirs dont toutes les rencontres sont finies (« Après 3 soirs »).
    const nightsDone = weekRounds.filter((r) => {
      const of = meetings.filter((m) => m.night === r.number)
      return of.length > 0 && of.every((m) => m.score.finished)
    }).length
    return { loading: rows === null, week, teams, meetings, rounds: weekRounds, seat, standings, nightsDone }
  }, [rows, participants, week, rounds, matches, byes])
}
