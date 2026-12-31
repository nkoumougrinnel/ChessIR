/** Onglet « Semaine » : le classement de la semaine en cours, avec le bilan de chacun (maquette ClassementSemaine). */
import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { fetchWeekStandings } from '../../lib/api'
import { withoutSuspended } from '../../lib/ranking'
import type { StandingRow } from '../../lib/types'
import { cx, Spinner } from '../../components/ui'
import { orderStandings, recordLine, weekTitle } from './rules'

function WeekRows({ rows }: { rows: StandingRow[] }) {
  const { profile } = useAuth()
  return (
    <ol className="-mx-4">
      {rows.map((r) => {
        const mine = r.profile_id === profile?.id
        return (
          <li key={r.participant_id}>
            <Link
              to={`/joueurs/${r.participant_id}`}
              className={cx('grid min-h-[58px] grid-cols-[36px_1fr_auto] items-center gap-2 px-5 py-1.5', mine ? 'bg-ink text-night-950' : 'hover:bg-white/[0.03]')}
            >
              <span className="font-display text-[18px] font-bold">{r.rank}</span>
              <span className="min-w-0">
                <span className="block truncate text-[17px] font-semibold">{r.display_name}</span>
                <span className={cx('block text-[15px]', mine ? 'text-night-700' : 'text-muted')}>{recordLine(r.wins, r.draws)}</span>
              </span>
              <span className="font-display text-[22px] font-extrabold tabular-nums">{r.points}</span>
            </Link>
          </li>
        )
      })}
    </ol>
  )
}

/** `tabs` : les onglets Général / Semaine, posés dans le bandeau comme sur la maquette. */
export function WeekStandings({ tabs }: { tabs: ReactNode }) {
  const { weeks, standings, participants, participantById } = useChampionship()
  const [rows, setRows] = useState<StandingRow[] | null>(null)
  const week = weeks[0] ?? null

  useEffect(() => {
    if (!week) return
    let alive = true
    setRows(null)
    const suspended = (id: string) => participants.find((p) => p.id === id)?.status === 'suspended'
    fetchWeekStandings(week.id)
      .then((r) => alive && setRows(withoutSuspended(r, suspended)))
      .catch(() => alive && setRows([]))
    return () => {
      alive = false
    }
  }, [week, standings, participants])

  return (
    <>
      <div className="-mx-4 -mt-4 bg-night-800 px-5 pt-12">
        <h1 className="font-display text-[clamp(40px,12vw,48px)] leading-none font-extrabold tracking-[-2px]">{week ? weekTitle(week.start_date) : 'Semaine'}</h1>
        <div className="mt-8 [&>div]:mb-0">{tabs}</div>
      </div>
      {!week ? (
        <p className="py-8 text-center text-[15px] text-muted">Aucune semaine jouée pour le moment.</p>
      ) : !rows ? (
        <div className="grid place-items-center py-10"><Spinner /></div>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-[15px] text-muted">Personne n'a encore joué cette semaine.</p>
      ) : (
        <WeekRows rows={orderStandings(rows, (id) => participantById.get(id)?.rating)} />
      )}
    </>
  )
}
