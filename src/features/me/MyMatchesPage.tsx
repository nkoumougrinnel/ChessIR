/** « Mes matchs » : à venir et passés, filtrés par saison. */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Swords } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { EmptyState, ErrorBox, PageHeader, PageLoader, cx } from '../../components/ui'
import type { ParticipantGame } from '../../lib/types'
import { TIMEZONE, eveningClock } from '../tonight/clock'
import { capitalize, seasonMonth, useSeasons } from '../standings/seasons'
import { useMyGames } from './myGames'
import { gameLine, pillOf } from './pills'
import { useHoursOn } from '../tonight/useHours'

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric' })
const noon = (d: string) => new Date(`${d}T12:00:00+01:00`)

export default function MyMatchesPage() {
  const { profile } = useAuth()
  const { tournament, profiles } = useChampionship()
  const { data, error } = useMyGames(profile?.id)
  const seasons = useSeasons()
  const [filter, setFilter] = useState<string>('all')
  const { startOn } = useHoursOn()

  if (error) return <><PageHeader title="" back /><ErrorBox>Impossible de charger tes matchs. Vérifie ta connexion.</ErrorBox></>
  if (!data || !seasons) return <PageLoader />

  const played = seasons.filter((s) => data.games.some((g) => g.tournament_id === s.id))
  const games = data.games.filter((g) => filter === 'all' || g.tournament_id === filter)
  const today = eveningClock(new Date()).date
  // Un match prévu dont la date est passée n'est plus « à venir » : il n'a pas été joué.
  const isUpcoming = (g: ParticipantGame) => g.status === 'scheduled' && g.play_date >= today
  const upcoming = games.filter(isUpcoming).reverse()
  const past = games.filter((g) => !isUpcoming(g))
  const name = (g: ParticipantGame) => profiles.get(data.opponentProfile.get(g.opponent_id) ?? '')?.display_name ?? 'Joueur'

  const row = (g: ParticipantGame, right: React.ReactNode, sub?: string) => {
    const body = (
      <>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-semibold">{name(g)}</span>
          {sub && <span className="block text-[15px] text-muted">{sub}</span>}
        </span>
        {right}
      </>
    )
    const cls = 'flex min-h-[64px] items-center gap-3 border-t border-line py-2'
    // La fiche du match ne connaît que la saison en cours.
    return (
      <li key={g.match_id}>
        {g.tournament_id === tournament?.id ? <Link to={`/matchs/${g.match_id}`} className={cls}>{body}</Link> : <div className={cls}>{body}</div>}
      </li>
    )
  }

  return (
    <>
      <PageHeader title="" back />
      <h1 className="font-display text-[44px] leading-none font-extrabold tracking-[-2px]">Mes matchs</h1>
      {played.length > 1 && (
        <div className="mt-5 flex flex-wrap gap-2.5">
          {[['all', 'Tous'] as const, ...played.map((s) => [s.id, capitalize(seasonMonth(s))] as const)].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              aria-pressed={filter === key}
              className={cx(
                'min-h-11 rounded-full px-5 text-[16px] font-semibold',
                filter === key ? 'bg-gold-400 text-night-950' : 'border-2 border-night-400 hover:bg-white/[0.04]',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {games.length === 0 && (
        <EmptyState icon={Swords} title="Pas encore de match">Ton premier adversaire apparaît après le tirage.</EmptyState>
      )}
      {upcoming.length > 0 && (
        <section className="mt-7">
          <h2 className="mb-2 font-display text-[22px] font-bold">À venir</h2>
          <ul>
            {upcoming.map((g) =>
              row(g, <span className={cx('shrink-0 text-[16px] font-semibold', g.play_date === today && 'text-gold-400')}>
                {g.play_date === today ? `Ce soir, ${startOn(g.play_date)}` : `${capitalize(WEEKDAY.format(noon(g.play_date)))}, ${startOn(g.play_date)}`}
              </span>),
            )}
          </ul>
        </section>
      )}
      {past.length > 0 && (
        <section className="mt-7">
          <h2 className="mb-2 font-display text-[22px] font-bold">Passés</h2>
          <ul>
            {past.map((g) => {
              const [label, cls] = pillOf(g)
              return row(g, <span className={cx('shrink-0 rounded-full px-4 py-1.5 text-[15px] font-semibold', cls)}>{label}</span>, gameLine(g))
            })}
          </ul>
        </section>
      )}
    </>
  )
}
