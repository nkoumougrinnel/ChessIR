/** Les distinctions gagnées par un joueur, toutes saisons confondues (Moi, son profil, Mes distinctions). */
import { useEffect, useState } from 'react'
import { useChampionship } from '../../state/championship'
import { fetchEarnedIds } from './api'

export function useEarnedIds(profileId: string | undefined) {
  const { weeks } = useChampionship()
  const [earned, setEarned] = useState<Set<string> | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    if (!profileId) return
    let alive = true
    fetchEarnedIds(profileId).then(
      (ids) => alive && (setEarned(ids), setError(false)),
      () => alive && setError(true),
    )
    return () => {
      alive = false
    }
    // Un nouveau tirage peut avoir décerné des distinctions.
  }, [profileId, weeks])
  return { earned, error }
}
