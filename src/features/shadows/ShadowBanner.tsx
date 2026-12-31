/** Bandeau du profil : le masque du joueur, ou « Éveillé, sans masque ». */
import { Link } from 'react-router-dom'
import { cx } from '../../components/ui'
import { ShadowMask } from './ShadowMask'
import { useShadows } from './useShadows'
import { KING_PLACE, maskFor } from './rules'

export function ShadowBanner({ profileId }: { profileId: string }) {
  const { rows, loading } = useShadows()
  if (loading) return null
  const place = rows.find((r) => r.profile_id === profileId)?.place ?? null
  const masked = place !== null
  return (
    <Link
      to="/ombres"
      className={cx(
        '-mx-4 flex min-h-[52px] items-center gap-3 px-5 text-[16px] font-semibold',
        masked ? 'bg-gold-400 text-night-950' : 'bg-night-600 text-ink',
      )}
    >
      {masked && <ShadowMask place={place} size={24} onGold />}
      <span className="min-w-0 flex-1 truncate">
        {masked ? (place === KING_PLACE ? `Le Roi · ${maskFor(place).name}` : maskFor(place).name) : 'Éveillé, sans masque'}
      </span>
      <span className="shrink-0">Voir les Ombres</span>
    </Link>
  )
}
