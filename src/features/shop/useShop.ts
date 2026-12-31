/** Mon solde et mes achats du mois. */
import { useCallback, useEffect, useState } from 'react'
import { friendlyError } from '../../lib/supabase'
import { useAuth } from '../../state/auth'
import { fetchMyTokens } from '../tokens/api'
import { fetchMyPurchases, type Purchase } from './api'
import { currentMonth, type ItemKey } from './items'

export function useShop() {
  const { profile } = useAuth()
  const profileId = profile?.id
  const [balance, setBalance] = useState<number | null>(null)
  const [purchases, setPurchases] = useState<Purchase[]>([])
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => {
    if (!profileId) return
    try {
      const [b, p] = await Promise.all([fetchMyTokens(), fetchMyPurchases(profileId, currentMonth())])
      setBalance(b)
      setPurchases(p)
      setError(null)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    }
  }, [profileId])
  useEffect(() => {
    void load()
  }, [load])
  const owned = (item: ItemKey) => purchases.find((p) => p.item === item)
  return { balance, purchases, owned, error, reload: load }
}
