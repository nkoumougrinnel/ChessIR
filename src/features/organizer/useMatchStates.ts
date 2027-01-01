/** Chaque match du championnat avec son état pour l'organisateur (rafraîchi toutes les 15 s). */
import { useMemo } from 'react'
import { challengeState, useNow } from '../../components/challenge'
import type { Match } from '../../lib/types'
import { useChampionship } from '../../state/championship'
import { eveningClock, hoursOf } from '../tonight/clock'
import { matchState, type MatchState } from './rules'

export interface MatchRow {
  match: Match
  playDate: string
  state: MatchState
}

const REFRESH = 15_000

export function useMatchStates(): MatchRow[] {
  const { matches, roundById, challenges } = useChampionship()
  const now = useNow(REFRESH)
  return useMemo(() => {
    const clock = eveningClock(new Date(now))
    return matches
      .map((m) => {
        const round = roundById.get(m.round_id)
        const playDate = round?.play_date ?? ''
        const live = challenges.some((c) => c.match_id === m.id && challengeState(c, now) === 'live')
        return { match: m, playDate, state: matchState(m, playDate, live, clock, hoursOf(round).deadline) }
      })
      .filter((r) => r.playDate !== '')
  }, [matches, roundById, challenges, now])
}
