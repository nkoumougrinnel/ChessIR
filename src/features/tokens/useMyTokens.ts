/** Solde et historique de jetons du joueur connecté. */
import { useCallback, useEffect, useState } from 'react'
import { friendlyError } from '../../lib/supabase'
import { useAuth } from '../../state/auth'
import { fetchMyMoves } from './api'
import type { TokenMove } from './rules'

export function useMyTokens() {
  const { profile } = useAuth()
  const profileId = profile?.id
  const [moves, setMoves] = useState<TokenMove[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    if (!profileId) return
    setError(null)
    try {
      setMoves(await fetchMyMoves(profileId))
    } catch (e) {
      setError(friendlyError((e as Error).message))
    }
  }, [profileId])
  useEffect(() => {
    void load()
  }, [load])
  const balance = moves?.reduce((s, m) => s + m.amount, 0) ?? null
  return { moves, balance, error, reload: load }
}
