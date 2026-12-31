/** Le masque d'une place : or pour le Roi et les Ombres hautes, blanc doux pour les basses (nuit sur fond or). */
import { cx } from '../../components/ui'
import { MASK_VIEWBOX } from './masks'
import { isHighPlace, maskFor } from './rules'

export function ShadowMask({ place, size, onGold, className }: { place: number; size: number; onGold?: boolean; className?: string }) {
  const mask = maskFor(place)
  return (
    <svg
      viewBox={MASK_VIEWBOX}
      width={size}
      height={(size * 72) / 60}
      role="img"
      aria-label={mask.name}
      className={cx('shrink-0', onGold ? 'fill-night-950' : isHighPlace(place) ? 'fill-gold-400' : 'fill-ink', className)}
    >
      <path d={mask.path} fillRule="evenodd" />
    </svg>
  )
}
