/** Après la publication du podium, l'écran Ce soir : sur le podium, mon mois, ou le podium pour tous. */
import { Link } from 'react-router-dom'
import { TonightHeader } from '../tonight/parts'
import { MonthEnd, PodiumMe, PodiumView } from './PodiumScreens'
import { PODIUM_SIZE } from './rules'
import type { Podium } from './usePodium'

export function PodiumTonight({ p, now }: { p: Podium; now: number }) {
  const onPodium = p.myPos != null && p.myPos <= PODIUM_SIZE
  return (
    <>
      <TonightHeader now={now} band="night" />
      {onPodium ? (
        <PodiumMe p={p} />
      ) : p.myRow ? (
        <MonthEnd p={p} />
      ) : (
        <PodiumView
          p={p}
          action={p.prizes.length > 0 && <Link to="/prix" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Recevoir mes prix</Link>}
        />
      )}
    </>
  )
}
