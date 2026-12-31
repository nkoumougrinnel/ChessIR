/** Le résultat de ce match se partage-t-il ? Il faut son journal : une décision de l'organisateur ou une contestation l'interdit. */
import { useEffect, useState } from 'react'
import { fetchMatchLog } from '../../lib/api'
import type { Match } from '../../lib/types'
import { canShareResult } from './rules'

export function useCanShareResult(match: Pick<Match, 'id' | 'status'>): boolean {
  const [allowed, setAllowed] = useState(false)
  const validated = match.status === 'validated'
  useEffect(() => {
    setAllowed(false)
    if (!validated) return
    let live = true
    // Sans journal (hors ligne), on ne propose pas le partage : mieux vaut rien qu'un lien vers un refus.
    fetchMatchLog(match.id).then((log) => live && setAllowed(canShareResult('validated', log)), () => {})
    return () => {
      live = false
    }
  }, [match.id, validated])
  return allowed
}
