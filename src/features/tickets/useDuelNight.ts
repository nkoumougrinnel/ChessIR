/**
 * Le soir de duel vu par un joueur : son ticket (s'il en a un), les places
 * qu'il peut viser, et les duels déjà choisis ce soir-là.
 */
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { eveningClock } from '../tonight/clock'
import { fetchMyTicket, fetchNightDuels, fetchTargets, type MyTicket, type NightDuel, type Target } from './api'
import { ticketStatus } from './rules'

export function useDuelNight() {
  const { session } = useAuth()
  const { tournament } = useChampionship()
  const today = eveningClock(new Date()).date
  const [ticket, setTicket] = useState<MyTicket | null>(null)
  const [targets, setTargets] = useState<Target[]>([])
  const [duels, setDuels] = useState<NightDuel[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const userId = session?.user.id

  const load = useCallback(async () => {
    if (!tournament || !userId) return setLoading(false)
    setError(null)
    try {
      const mine = await fetchMyTicket(tournament.id, userId, today)
      const open = mine && ticketStatus(mine, Date.now()) === 'open'
      const [t, d] = await Promise.all([open ? fetchTargets(mine.id) : Promise.resolve([]), fetchNightDuels(tournament.id, mine?.play_date ?? today)])
      setTicket(mine)
      setTargets(t)
      setDuels(d)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [tournament, userId, today])

  useEffect(() => {
    void load()
  }, [load])

  const status = ticket ? ticketStatus(ticket, Date.now()) : null
  return {
    today,
    /** Le soir dont on montre les duels : celui de mon ticket, sinon ce soir. */
    date: ticket?.play_date ?? today,
    ticket,
    status,
    /** Le ticket est ouvert : on peut choisir une Ombre. */
    choosing: status === 'open',
    targets,
    duels,
    loading,
    error,
    reload: load,
  }
}
