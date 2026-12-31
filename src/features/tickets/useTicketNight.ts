/** Les candidats et les tickets envoyés d'un soir de duel, pour l'organisateur. */
import { useCallback, useEffect, useState } from 'react'
import { friendlyError } from '../../lib/supabase'
import { useChampionship } from '../../state/championship'
import { eveningClock } from '../tonight/clock'
import { fetchCandidates, fetchSentTickets, type Candidate, type SentTicket } from './api'
import { nextDuelNight } from './rules'

export function useTicketNight() {
  const { tournament } = useChampionship()
  const today = eveningClock(new Date()).date
  const date = nextDuelNight(today)
  const [candidates, setCandidates] = useState<Candidate[] | null>(null)
  const [sent, setSent] = useState<SentTicket[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!tournament) return
    setError(null)
    try {
      const [c, s] = await Promise.all([fetchCandidates(tournament.id, date), fetchSentTickets(tournament.id, date)])
      setCandidates(c)
      setSent(s)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    }
  }, [tournament, date])

  useEffect(() => {
    void load()
  }, [load])

  return { tournamentId: tournament?.id ?? null, today, date, candidates, sent, error, reload: load }
}
