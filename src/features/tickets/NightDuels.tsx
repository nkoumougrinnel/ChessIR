/** « Les duels de ce soir » : qui défie qui, pour quelle place (maquette SoirTicket). */
import { Link } from 'react-router-dom'
import { ChevronRight } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import { placeLabel } from '../shadows/rules'
import { eveningClock } from '../tonight/clock'
import type { NightDuel } from './api'
import { whenLabel } from './rules'

const SATURDAY = 6
const NOON = 12 * 60

export function NightDuels({ duels, date, today }: { duels: NightDuel[]; date: string; today: string }) {
  const { profiles, matches, roundById, participants, me } = useChampionship()
  /** Les deux joueurs vont à la fiche du match ; les autres, à la fiche du duel pour miser. */
  const linkOf = (d: NightDuel) => {
    const target = participants.find((p) => p.profile_id === d.target)?.id
    const m = matches.find((x) => x.stage === 'duel' && x.black_id === target && roundById.get(x.round_id)?.play_date === date)
    if (!m) return `/ombres/${d.target_place}`
    const playing = me != null && [d.attacker, d.target].includes(me.profile_id)
    return playing ? `/matchs/${m.id}` : `/duels/${m.id}`
  }
  const nameOf = (id: string) => profiles.get(id)?.display_name ?? 'Joueur'
  const saturday = new Date(`${date}T12:00:00Z`).getUTCDay() === SATURDAY
  const beforeNoon = date > today || eveningClock(new Date()).minutes < NOON
  const awakeLater = saturday && beforeNoon
  if (duels.length === 0 && !awakeLater) return null
  const when = whenLabel(date, today)
  return (
    <section className="mt-8">
      <h2 className="font-display text-[22px] font-bold">{when === 'ce soir' ? 'Les duels de ce soir' : `Les duels de ${when}`}</h2>
      <ul className="mt-3 divide-y divide-line border-y border-line">
        {duels.map((d) => (
          <li key={d.target_place}>
            <Link to={linkOf(d)} className="flex min-h-[64px] items-center gap-3 py-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[17px] font-semibold">
                  {nameOf(d.attacker)} <span className="font-normal text-muted">défie</span> {nameOf(d.target)}
                </span>
                <span className="text-[15px] text-muted">Pour la {placeLabel(d.target_place)} place</span>
              </span>
              <ChevronRight size={20} />
            </Link>
          </li>
        ))}
      </ul>
      {awakeLater && <p className="mt-4 text-[16px] text-muted">Les défis des Éveillés s'ajoutent ici à midi.</p>}
    </section>
  )
}
