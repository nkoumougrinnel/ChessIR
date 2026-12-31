/** Onglet « Semaine » : le classement d'une semaine, avec les flèches pour passer d'une semaine à l'autre. */
import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { fetchWeekStandings } from '../../lib/api'
import { withoutSuspended } from '../../lib/ranking'
import { pad2, weekRange } from '../../lib/format'
import type { StandingRow } from '../../lib/types'
import { Spinner } from '../../components/ui'
import { orderStandings } from './rules'
import { StandingsTable } from './StandingsTable'

export function WeekStandings() {
  const { profile } = useAuth()
  const { weeks, activeWeek, standings, participants, participantById } = useChampionship()
  const [idx, setIdx] = useState(0) // 0 = semaine la plus récente
  const [rows, setRows] = useState<StandingRow[] | null>(null)
  const week = weeks[idx] ?? null

  useEffect(() => {
    if (!week) return
    let alive = true
    setRows(null)
    const suspended = (id: string) => participants.find((p) => p.id === id)?.status === 'suspended'
    fetchWeekStandings(week.id)
      .then((r) => {
        // La vue de la semaine n'a pas la note : on prend celle du participant.
        const withRating = withoutSuspended(r, suspended).map((x) => ({ ...x, rating: participantById.get(x.participant_id)?.rating ?? null }))
        if (alive) setRows(withRating)
      })
      .catch(() => alive && setRows([]))
    return () => {
      alive = false
    }
  }, [week, standings, participants, participantById])

  if (!week) return <p className="py-8 text-center text-[15px] text-muted">Aucune semaine jouée pour le moment.</p>
  const arrow = 'grid size-11 place-items-center rounded-full text-muted hover:bg-white/5 disabled:opacity-30'
  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <button className={arrow} disabled={idx >= weeks.length - 1} onClick={() => setIdx((i) => i + 1)} aria-label="Semaine précédente">
          <ChevronLeft size={22} />
        </button>
        <p className="text-center text-[14px] text-muted">
          <span className="block font-semibold text-ink">Semaine {pad2(week.number)}</span>
          {weekRange(week.start_date, week.kind)} · {week.id === activeWeek?.id ? 'en cours' : 'clôturée'}
        </p>
        <button className={arrow} disabled={idx === 0} onClick={() => setIdx((i) => i - 1)} aria-label="Semaine suivante">
          <ChevronRight size={22} />
        </button>
      </div>
      {!rows ? (
        <div className="grid place-items-center py-10"><Spinner /></div>
      ) : rows.length === 0 ? (
        <p className="py-8 text-center text-[15px] text-muted">Personne n'a encore joué cette semaine.</p>
      ) : (
        <StandingsTable rows={orderStandings(rows, (id) => participantById.get(id)?.rating)} myProfileId={profile?.id} />
      )}
    </>
  )
}
