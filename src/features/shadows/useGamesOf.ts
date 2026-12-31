/** Les matchs d'un joueur dans la saison en cours, du plus récent au plus ancien. */
import { useMemo } from 'react'
import { useMatchViews, type MatchView } from '../../state/championship'
import { outcomeFor, type Outcome } from '../../lib/format'

export interface MyGame extends MatchView {
  color: 'white' | 'black'
  opponentId: string
  outcome: Outcome | null
  /** L'utilisateur doit agir (confirmer un résultat déclaré par l'adversaire). */
  needsMyAnswer: boolean
}

/** Matchs d'un participant, du plus récent au plus ancien. */
export function useGamesOf(participantId: string | null | undefined, myProfileId?: string) {
  const views = useMatchViews()
  return useMemo<MyGame[]>(() => {
    if (!participantId) return []
    return views
      .filter((v) => v.match.white_id === participantId || v.match.black_id === participantId)
      .map((v) => {
        const color = v.match.white_id === participantId ? 'white' : 'black'
        return {
          ...v,
          color,
          opponentId: color === 'white' ? v.match.black_id : v.match.white_id,
          outcome: v.match.status === 'validated' && v.match.result ? outcomeFor(v.match.result, color) : null,
          needsMyAnswer:
            v.match.status === 'pending' && !!myProfileId && v.match.declared_by !== myProfileId,
        } satisfies MyGame
      })
  }, [views, participantId, myProfileId])
}
