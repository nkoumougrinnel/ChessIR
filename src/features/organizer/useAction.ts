/** Un geste de l'organisateur : occupé pendant l'appel, l'erreur en clair, puis une relecture. */
import { useState } from 'react'
import { friendlyError } from '../../lib/supabase'

export function useAction(after: () => Promise<unknown> | void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await fn()
      await after()
      return true
    } catch (e) {
      setError(friendlyError((e as Error).message))
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}
