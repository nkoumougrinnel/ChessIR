/** Numéro de mon adversaire pour ce match (le serveur ne le donne que pendant le match). */
import { useEffect, useState } from 'react'
import { fetchOpponentPhone } from '../participation/api'

export function useOpponentPhone(matchId: string | undefined) {
  const [phone, setPhone] = useState<string | null>(null)
  useEffect(() => {
    if (!matchId) return
    let alive = true
    fetchOpponentPhone(matchId)
      .then((p) => alive && setPhone(p))
      .catch(() => alive && setPhone(null)) // hors ligne ou numéro absent : pas de bouton
    return () => {
      alive = false
    }
  }, [matchId])
  return phone
}
