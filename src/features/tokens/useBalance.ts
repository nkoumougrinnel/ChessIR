/** Le solde de jetons seul (null tant qu'il charge ou si le réseau manque : la ligne de Moi se cache). */
import { useEffect, useState } from 'react'
import { fetchMyTokens } from './api'

export function useBalance(): number | null {
  const [balance, setBalance] = useState<number | null>(null)
  useEffect(() => {
    let alive = true
    fetchMyTokens().then((n) => alive && setBalance(n), () => alive && setBalance(null))
    return () => {
      alive = false
    }
  }, [])
  return balance
}
