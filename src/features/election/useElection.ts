/** Le vote de l'élu de mon équipe : heures, candidats, mon bulletin, participation, élus. */
import { useCallback, useEffect, useState } from 'react'
import { useChampionship } from '../../state/championship'
import { useNow } from '../../components/challenge'
import { useMyTeam } from '../teams/useMyTeam'
import { fetchElection, settleElection } from './api'
import { electionPhase, teamCandidates, voteRole } from './rules'

const MINUTE = 60_000
type Data = Awaited<ReturnType<typeof fetchElection>>

export function useElection() {
  const { tournament, weeks } = useChampionship()
  const team = useMyTeam()
  const now = useNow(MINUTE)
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState(false)
  const id = tournament?.id
  const hasTeams = weeks.some((w) => w.kind === 'teams')

  const load = useCallback(async () => {
    if (!id || !hasTeams) return setData(null)
    try {
      setData(await fetchElection(id))
      setError(false)
    } catch {
      setError(true)
    }
  }, [id, hasTeams])
  useEffect(() => void load(), [load])

  const phase = data ? electionPhase(now, data.opens, data.closes, data.elected) : 'none'
  // Après midi, le premier qui passe déclenche le dépouillement.
  useEffect(() => {
    if (phase === 'counting' && id) settleElection(id).then(load, () => undefined)
  }, [phase, id, load])

  const me = team.me?.profile_id
  return {
    loading: !!id && hasTeams && data === null && !error,
    error,
    reload: load,
    phase,
    team: team.team,
    closes: data?.closes ?? null,
    candidates: teamCandidates(team.team, data?.candidates ?? []),
    allCandidates: data?.candidates ?? [],
    role: voteRole(me, team.team, data?.candidates ?? []),
    myVote: data?.myVote ?? null,
    turnout: data?.turnout ?? [],
    elected: data?.elected ?? [],
    myElected: data?.elected.find((e) => e.team_number === team.team) ?? null,
  }
}
export type Election = ReturnType<typeof useElection>
