/** Où en est le joueur connecté dans son inscription à la saison du championnat courant. */
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { useShadows } from '../shadows/useShadows'
import { KING_PLACE } from '../shadows/rules'
import { fetchMySeason, type MySeason } from './api'
import { seasonStep, type SeasonStep } from './steps'
import { markNewsSeen, markWelcomeSeen, seenNews, seenWelcome } from './storage'

export interface Season {
  step: SeasonStep
  loading: boolean
  error: string | null
  /** Renseigné seulement quand le joueur n'a pas encore participé. */
  details: MySeason | null
  /** Je suis le Roi du championnat courant. */
  isKing: boolean
  refresh: () => Promise<void>
  dismissNews: () => void
  dismissWelcome: () => void
}

export function useSeason(): Season {
  const { session } = useAuth()
  const { tournament, participants, weeks, reload } = useChampionship()
  const mine = participants.find((p) => p.profile_id === session?.user.id) ?? null
  const { myPlace } = useShadows()
  // Les détails (numéro, décembre) ne servent qu'avant la participation.
  const needDetails = !!tournament?.registration_open && tournament.status !== 'finished' && !mine
  const [details, setDetails] = useState<MySeason | null>(null)
  const [loading, setLoading] = useState(needDetails)
  const [error, setError] = useState<string | null>(null)
  const [, setTick] = useState(0)

  const load = useCallback(async () => {
    if (!tournament || !needDetails) return
    setLoading(true)
    setError(null)
    try {
      setDetails(await fetchMySeason(tournament.id))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [tournament, needDetails])

  useEffect(() => {
    void load()
  }, [load])

  const active = !!tournament && tournament.status !== 'finished'
  const step = !active
    ? 'none'
    : seasonStep({
        registrationOpen: tournament.registration_open,
        status: mine?.status ?? null,
        hasPhone: details?.has_phone ?? false,
        isReturning: details?.is_returning ?? false,
        beforeFirstDraw: weeks.length === 0,
        isKing: myPlace === KING_PLACE,
        seenNews: seenNews(),
        seenWelcome: seenWelcome(tournament.id),
      })

  return {
    // Tant que les détails manquent, on ne devine pas l'écran.
    step: needDetails && !details ? 'none' : step,
    loading: needDetails && loading,
    error,
    details,
    isKing: myPlace === KING_PLACE,
    refresh: async () => {
      await load()
      await reload()
    },
    dismissNews: () => (markNewsSeen(), setTick((t) => t + 1)),
    dismissWelcome: () => (tournament && markWelcomeSeen(tournament.id), setTick((t) => t + 1)),
  }
}
