/** Les 12 Ombres et le Roi. */
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import { ErrorBox, PageLoader, cx } from '../../components/ui'
import { ShadowMask } from './ShadowMask'
import { useShadows } from './useShadows'
import { KING_PLACE, LAST_HIGH_PLACE, SHADOW_COUNT, maskFor } from './rules'
import { useDuelNight } from '../tickets/useDuelNight'
import { duelTag } from '../tickets/rules'
import { TicketStrip } from './TicketStrip'

const SHADOW_PLACES = Array.from({ length: SHADOW_COUNT }, (_, i) => i + 1)

export default function ShadowsPage() {
  const { profiles } = useChampionship()
  const { loading, error, byPlace, king } = useShadows()
  const night = useDuelNight()
  const free = new Set(night.choosing ? night.targets.filter((t) => t.available).map((t) => t.place) : [])
  const profileName = (id: string) => profiles.get(id)?.display_name ?? 'un Éveillé'
  const nameOf = (place: number) => {
    const row = byPlace.get(place)
    return row ? (profiles.get(row.profile_id)?.display_name ?? '—') : null
  }

  if (loading) return <PageLoader />
  if (error) return <div className="pt-6"><ErrorBox>Impossible de charger les Ombres. Vérifie ta connexion.</ErrorBox></div>
  if (byPlace.size === 0)
    return (
      <div className="flex flex-col items-center px-6 pt-16 text-center">
        <ShadowMask place={KING_PLACE} size={72} />
        <h1 className="mt-5 font-display text-[28px] font-extrabold tracking-[-1px]">Les Ombres arrivent</h1>
        <p className="mt-2 text-[15px] text-muted">L'organisateur dévoile bientôt le Roi et les 12 Ombres.</p>
      </div>
    )

  return (
    <div className="-mx-4 pb-4">
      <header className="flex items-center gap-4 bg-night-900 px-5 pt-10 pb-6">
        <div className="min-w-0 flex-1">
          <p className="text-[16px] text-muted">Le Roi</p>
          <h1 className="mt-1 truncate font-display text-[clamp(34px,11vw,48px)] leading-none font-extrabold tracking-[-2px]">
            {nameOf(KING_PLACE) ?? 'À nommer'}
          </h1>
          <p className="mt-2 text-[15px] text-muted">À défier du 29 au 31 janvier</p>
        </div>
        <Link to={`/ombres/${KING_PLACE}`} aria-label={`${maskFor(KING_PLACE).name}${king ? '' : ', place libre'}`}>
          <ShadowMask place={KING_PLACE} size={96} />
        </Link>
      </header>
      <ul>
        {SHADOW_PLACES.map((place) => (
          <li key={place}>
            {place === LAST_HIGH_PLACE + 1 && (
              <p className="bg-night-600 px-5 py-2 text-[14px] font-semibold">Ombres basses, de la 7e à la 12e</p>
            )}
            <Link
              to={`/ombres/${place}`}
              className={cx(
                'flex min-h-11 items-center gap-4 border-b border-night-950/40 px-5 hover:bg-white/[0.04]',
                place > LAST_HIGH_PLACE ? 'bg-night-700' : 'bg-night-800',
              )}
            >
              <span className="w-7 font-display text-[18px] font-extrabold">{place}</span>
              <ShadowMask place={place} size={28} />
              <span className={cx('min-w-0 flex-1 truncate text-[16px] font-semibold', !nameOf(place) && 'text-faint')}>
                {nameOf(place) ?? 'Place libre'}
              </span>
              {free.has(place) ? (
                <span className="rounded-full border-2 border-ink px-3 py-0.5 text-[15px] font-semibold">Libre</span>
              ) : (
                duelTag(place, night.duels, profileName) && <span className="shrink-0 text-[15px] text-muted">{duelTag(place, night.duels, profileName)}</span>
              )}
              <ChevronRight size={20} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
      {night.choosing && night.ticket && <TicketStrip kind={night.ticket.kind} anyFree={free.size > 0} />}
    </div>
  )
}
