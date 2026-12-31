/**
 * Les soirs du Roi, à l'écran Ce soir : le Roi voit ses Ombres, l'Ombre du soir son combat
 * puis son résultat, les autres l'annonce puis le direct. Pendant la partie elle-même
 * (défi, direct, confirmation), l'Ombre garde l'écran ordinaire du match.
 */
import { TonightHeader } from '../tonight/parts'
import { KingLive } from './KingLive'
import { KingAfter, KingAnnounce, KingMyTurn, KingView } from './KingScreens'
import type { King } from './useKing'

export type KingMoment = 'view' | 'turn' | 'after' | 'announce' | 'live'
const BEFORE_PLAY = new Set(['day', 'hour', 'late', 'rest', 'no-draw'])

/** Ce que les combats du Roi montrent ce soir, ou null (l'écran ordinaire). */
export function kingMoment(k: King, state: string): KingMoment | null {
  if (k.loading || k.tonight.length === 0) return null
  if (k.isKing) return 'view'
  const mine = k.mine && k.mine.date === k.today ? k.mine : null
  if (mine) {
    if (mine.state === 'beaten' || mine.state === 'held') return 'after'
    return BEFORE_PLAY.has(state) ? 'turn' : null
  }
  return k.bouts.some((b) => b.launched_at) ? 'live' : 'announce'
}

export function KingTonight({ k, moment }: { k: King; moment: KingMoment }) {
  return (
    <>
      <TonightHeader now={k.now} band="night" />
      {moment === 'view' && <KingView k={k} />}
      {moment === 'turn' && <KingMyTurn k={k} b={k.mine!} />}
      {moment === 'after' && <KingAfter k={k} b={k.mine!} />}
      {moment === 'announce' && <KingAnnounce k={k} />}
      {moment === 'live' && <KingLive k={k} />}
    </>
  )
}
