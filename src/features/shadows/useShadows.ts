/** Le Roi et les Ombres du championnat courant. */
import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { fetchShadows, type ShadowRow } from './api'
import { KING_PLACE } from './rules'

export function useShadows() {
  const { session } = useAuth()
  const { tournament } = useChampionship()
  const [rows, setRows] = useState<ShadowRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!tournament) return setLoading(false)
    setError(null)
    try {
      setRows(await fetchShadows(tournament.id))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [tournament])

  useEffect(() => {
    void load()
  }, [load])

  const byPlace = new Map(rows.map((r) => [r.place, r]))
  return {
    rows,
    loading,
    error,
    reload: load,
    byPlace,
    king: byPlace.get(KING_PLACE) ?? null,
    /** Ma place (0 = le Roi), ou null : « Éveillé, sans masque ». */
    myPlace: rows.find((r) => r.profile_id === session?.user.id)?.place ?? null,
  }
}
