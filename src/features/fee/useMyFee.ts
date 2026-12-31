/** Mon paiement de cotisation pour le championnat en cours. */
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { fetchMyFee } from './api'
import { feeStep, type FeePayment } from './rules'

export function useMyFee() {
  const { session } = useAuth()
  const { tournament, participants } = useChampionship()
  const [payment, setPayment] = useState<FeePayment | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const profileId = session?.user.id

  const reload = useCallback(async () => {
    if (!tournament || !profileId) return setLoading(false)
    try {
      setPayment(await fetchMyFee(tournament.id, profileId))
      setError(false)
    } catch {
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [tournament, profileId])

  // `participants` : quand l'organisateur valide, ma participation change et on relit le paiement.
  useEffect(() => {
    void reload()
  }, [reload, participants])

  return { payment, step: feeStep(payment), loading, error, reload }
}
