/** Organisateur : les matchs, soir par soir (maquette OrgaMatchs). */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRight, Swords } from 'lucide-react'
import { EmptyState, PageHeader, cx } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { eveningClock } from '../tonight/clock'
import { dayLabel, stateLabel } from './rules'
import { useMatchStates } from './useMatchStates'

/** Les deux derniers soirs de match jusqu'à ce soir, puis « Tous ». */
const RECENT_NIGHTS = 2
const ALL = 'all'

export default function OrganizerMatchesPage() {
  const { nameOf } = useChampionship()
  const rows = useMatchStates()
  const today = eveningClock(new Date()).date
  const nights = [...new Set(rows.map((r) => r.playDate).filter((d) => d <= today))].sort().reverse().slice(0, RECENT_NIGHTS)
  const [picked, setPicked] = useState<string | null>(null)
  const filter = picked ?? nights[0] ?? ALL
  const shown = rows
    .filter((r) => filter === ALL || r.playDate === filter)
    .sort((a, b) => b.playDate.localeCompare(a.playDate) || order(a.state) - order(b.state))

  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser" />
      <h1 className="font-display text-[clamp(44px,14vw,56px)] leading-none font-extrabold tracking-[-2.5px]">Matchs</h1>
      <div className="mt-6 flex flex-wrap gap-3">
        {[...nights, ALL].map((n) => (
          <button
            key={n}
            onClick={() => setPicked(n)}
            className={cx(
              'min-h-11 rounded-full px-5 text-[17px] font-semibold',
              filter === n ? 'bg-gold-400 text-night-950' : 'border-2 border-night-400',
            )}
          >
            {n === ALL ? 'Tous' : dayLabel(n)}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <div className="mt-10"><EmptyState icon={Swords} title="Pas encore de match">Les matchs arrivent avec le tirage.</EmptyState></div>
      ) : (
        <ul className="mt-6 divide-y divide-line border-y border-line">
          {shown.map(({ match, state, playDate }) => {
            const label = stateLabel(state, match.result)
            return (
              <li key={match.id}>
                <Link to={`/organiser/matchs/${match.id}`} className="flex min-h-[52px] items-center gap-3 py-2">
                  <span className="min-w-0 flex-1 truncate text-[17px]">
                    {nameOf(match.white_id)} <span className="text-muted">contre</span> {nameOf(match.black_id)}
                    {filter === ALL && <span className="block text-[14px] text-muted">{dayLabel(playDate)}{match.stage === 'duel' ? ', duel' : ''}</span>}
                  </span>
                  <span className={cx('shrink-0 text-[17px] font-medium', label.alert ? 'text-gold-400' : 'text-muted')}>{label.text}</span>
                  <ChevronRight size={20} className="shrink-0" />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

/** Ce qui demande une décision d'abord, les matchs finis à la fin. */
const ORDER = ['late', 'disputed', 'not-started', 'to-confirm', 'live', 'unplayed', 'done']
const order = (s: string) => ORDER.indexOf(s)
