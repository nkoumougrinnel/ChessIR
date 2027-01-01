/** Un masque dont les yeux peuvent s'allumer : une lueur derrière lui se voit à travers ses trous. */
import { cx } from '../../components/ui'
import { ShadowMask } from './ShadowMask'
import { isHighPlace } from './rules'

export function GlowMask({ place, size, className, glow }: { place: number; size: number; className?: string; glow?: string }) {
  // Sur un masque doré, la lueur est claire ; sur un masque clair, elle est dorée.
  const tone = isHighPlace(place) ? 'var(--color-ink)' : 'var(--color-gold-300)'
  return (
    <div className={cx('relative', className)}>
      {glow && (
        <div
          aria-hidden
          className={cx('absolute inset-x-[22%] top-[26%] h-[26%] opacity-0', glow)}
          style={{ background: `radial-gradient(closest-side, ${tone}, transparent)` }}
        />
      )}
      <ShadowMask place={place} size={size} className="relative" />
    </div>
  )
}
