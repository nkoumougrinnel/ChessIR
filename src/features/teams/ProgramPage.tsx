/** Le programme des 5 soirs (maquette ProgrammeEquipes), et le détail d'une rencontre. */
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { CalendarDays } from 'lucide-react'
import { cx, EmptyState, PageHeader, PageLoader } from '../../components/ui'
import { TextLink } from '../participation/ui'
import { dayLabel } from '../organizer/rules'
import type { Meeting } from './meetings'
import { liveScore, pts } from './night'
import { MeetingCard } from './parts'
import { NIGHT_OFFSETS, teamName } from './rules'
import { useMyTeam } from './useMyTeam'
import { useHoursOn } from '../tonight/useHours'

const scoreOf = (m: Meeting, hour: string) => {
  if (m.score.finished) return `${pts(m.score.home)} – ${pts(m.score.away)}`
  const started = m.boards.some((b) => b.home && b.away && b.legs.some((l) => l?.result))
  if (!started) return hour
  const s = liveScore(m)
  return `${pts(s.home)} – ${pts(s.away)}`
}

export function ProgramPage() {
  const { startOn } = useHoursOn()
  const t = useMyTeam()
  const [params] = useSearchParams()
  if (t.loading) return <PageLoader />
  const focus = Number(params.get('equipe')) || t.team
  return (
    <>
      <PageHeader title="" back />
      <h1 className="font-display text-[clamp(44px,14vw,56px)] leading-none font-extrabold tracking-[-2px]">{NIGHT_OFFSETS.length} soirs</h1>
      {t.meetings.length === 0 && <EmptyState icon={CalendarDays} title="Pas encore de programme">Il paraît avec les équipes, le samedi 16 janvier.</EmptyState>}
      {t.rounds.map((r) => (
        <section key={r.id} className="mt-6">
          <h2 className="font-display text-[20px] font-bold">{dayLabel(r.play_date)}</h2>
          <ul className="-mx-4 mt-2 border-t border-line">
            {t.meetings
              .filter((m) => m.night === r.number)
              .map((m) => (
                <li key={`${m.home}-${m.away}`}>
                  <Link
                    to={`/rencontres/${m.night}/${m.home}`}
                    className={cx('grid min-h-[60px] grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-line px-5 text-[17px]', (m.home === focus || m.away === focus) && 'bg-night-800')}
                  >
                    <span className="font-semibold">{teamName(m.home)}</span>
                    <span className="text-center font-display font-bold">{scoreOf(m, startOn(r.play_date))}</span>
                    <span className="text-right font-semibold">{teamName(m.away)}</span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </>
  )
}

export function MeetingPage() {
  const { night, home } = useParams()
  const t = useMyTeam()
  if (t.loading) return <PageLoader />
  const m = t.meetings.find((x) => x.night === Number(night) && x.home === Number(home))
  if (!m)
    return (
      <>
        <PageHeader title="" back />
        <EmptyState icon={CalendarDays} title="Rencontre introuvable">Elle n’existe pas, ou la semaine n’est pas encore publiée.</EmptyState>
      </>
    )
  return (
    <>
      <PageHeader title={dayLabel(m.date)} back />
      <MeetingCard m={m} linkBoards />
      {m.score.finished && (
        <div className="mt-6 flex justify-center"><TextLink to={`/partager/rencontre/${m.night}/${m.home}`}>Partager la rencontre</TextLink></div>
      )}
    </>
  )
}
