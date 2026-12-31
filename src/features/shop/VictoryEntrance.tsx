/**
 * L'entrée de victoire : quand l'adversaire l'a prise ce mois-ci et qu'il a
 * gagné, le perdant la voit une fois avant son résultat (maquette ArticleVictoire).
 */
import { useEffect, useState } from 'react'
import { outcomeFor } from '../../lib/format'
import type { ChesscomGame } from '../../lib/types'
import { useChampionship } from '../../state/championship'
import type { TonightMatch } from '../tonight/useTonight'
import { VictoryArt } from './Art'
import { useCosmetics } from './useCosmetics'

/** Durée de l'animation avant le résultat. */
const SHOW_MS = 2600
const seenKey = (matchId: string) => `chessir:victoire-vue:${matchId}`

export function VictoryEntrance({ tm, game }: { tm: TonightMatch; game?: ChesscomGame }) {
  const { profileOf, nameOf } = useChampionship()
  const { hasVictory } = useCosmetics()
  const result = tm.match.result ?? game?.result_for_match ?? tm.match.declared_result
  const lost = result != null && outcomeFor(result, tm.color) === 'loss'
  const show = lost && hasVictory(profileOf(tm.opponentId)?.id) && localStorage.getItem(seenKey(tm.match.id)) === null
  const [open, setOpen] = useState(true)
  useEffect(() => {
    if (!show) return
    localStorage.setItem(seenKey(tm.match.id), '1')
    const t = setTimeout(() => setOpen(false), SHOW_MS)
    return () => clearTimeout(t)
  }, [show, tm.match.id])
  if (!show || !open) return null
  return (
    <button onClick={() => setOpen(false)} aria-label="Voir mon résultat" className="fixed inset-0 z-50 flex flex-col bg-night-800 motion-safe:animate-fade">
      <div className="flex-1"><VictoryArt big /></div>
      <p className="pb-16 text-center text-[18px] font-semibold">{nameOf(tm.opponentId)} a gagné</p>
    </button>
  )
}
