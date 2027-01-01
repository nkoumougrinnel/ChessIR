/** Une équipe (maquettes MonEquipe, FicheEquipe) : ses échiquiers, puis sa prochaine rencontre ou celle contre mon équipe. */
import { Link, useParams } from 'react-router-dom'
import { ChevronRight, Users } from 'lucide-react'
import { EmptyState, PageHeader, PageLoader } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { InfoRows, Note } from '../participation/ui'
import { dayLabel } from '../organizer/rules'
import { ShadowMask } from '../shadows/ShadowMask'
import { useShadows } from '../shadows/useShadows'
import { pts, sideOf, theTeam } from './night'
import { TeamMasks } from './parts'
import { LOW_OFFSET, TEAM_COUNT, teamName } from './rules'
import { useMyTeam } from './useMyTeam'
import { useHoursOn } from '../tonight/useHours'

export default function TeamPage() {
  const { startOn } = useHoursOn()
  const { number } = useParams()
  const t = useMyTeam()
  const { nameOf, participantById, profileOf } = useChampionship()
  const { rows } = useShadows()
  if (t.loading) return <PageLoader />
  const n = number ? Number(number) : t.team
  const team = t.teams.find((x) => x.number === n)
  if (!team)
    return (
      <>
        <PageHeader title="" back />
        <EmptyState icon={Users} title="Pas encore d’équipes">Les équipes sont publiées le samedi 16 janvier.</EmptyState>
      </>
    )
  const mine = team.number === t.team
  const rank = t.standings.find((r) => r.number === team.number)?.rank
  const placeOf = (id: string) => rows.find((r) => r.profile_id === profileOf(id)?.id)?.place ?? null
  const role = (place: number | null) => (place === team.number ? 'Capitaine, ' : place === team.number + LOW_OFFSET ? 'Second, ' : '')
  const meetings = t.meetings.filter((m) => m.home === team.number || m.away === team.number)
  const next = meetings.find((m) => !m.score.finished && m.date >= t.date) ?? null
  const versus = !mine && t.team ? meetings.find((m) => m.home === t.team || m.away === t.team) : undefined
  const opponent = mine && next ? t.opponentIn(next) : null

  let section: { title: string; rows: Array<[string, string]> } | null = null
  if (mine)
    section = next
      ? {
          title: 'Prochaine rencontre',
          rows: [
            [`${dayLabel(next.date)}, ${startOn(next.date)}`, `Contre ${theTeam(sideOf(next, team.number).opponent)}`],
            ['Ton adversaire', opponent ? `${nameOf(opponent)}, note ${participantById.get(opponent)?.rating ?? '—'}` : 'Personne en face'],
          ],
        }
      : null
  else if (versus && t.team) {
    const s = sideOf(versus, team.number)
    const result = versus.score.finished ? `${s.mine > s.theirs ? 'Gagné' : s.mine < s.theirs ? 'Perdu' : 'Égalité'} ${pts(s.mine)} – ${pts(s.theirs)}` : startOn(versus.date)
    section = { title: `Contre ${theTeam(t.team)}`, rows: [[dayLabel(versus.date), result]] }
  }

  return (
    <>
      <PageHeader title="" back />
      <div className="-mx-4 -mt-4 flex items-start justify-between gap-4 bg-night-800 px-5 pt-4 pb-6">
        <div className="min-w-0">
          <h1 className="font-display text-[clamp(48px,16vw,64px)] leading-none font-extrabold tracking-[-3px]">{teamName(team.number)}</h1>
          {rank && t.nightsDone > 0 && <p className="mt-3 text-[16px] text-muted">{rank === 1 ? '1re' : `${rank}e`} sur {TEAM_COUNT}</p>}
        </div>
        <TeamMasks team={team.number} size={84} />
      </div>
      <div className="mt-6 flex items-center justify-between">
        <h2 className="font-display text-[22px] font-bold">Par échiquier</h2>
        <Link to={`/equipes/programme?equipe=${team.number}`} className="inline-flex min-h-11 items-center text-[16px] underline underline-offset-4">
          {mine ? 'Programme' : 'Son programme'}
        </Link>
      </div>
      <ul className="mt-2">
        {team.members.map((id, i) => {
          const place = placeOf(id)
          return (
            <li key={id}>
              <Link to={`/joueurs/${id}`} className="flex min-h-[72px] items-center gap-4 border-t border-line">
                <span className="w-5 font-display text-[20px] font-bold">{i + 1}</span>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-night-800 text-[14px] font-bold">
                  {place != null ? <ShadowMask place={place} size={30} /> : nameOf(id).slice(0, 2).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[17px] font-semibold">{nameOf(id)}</span>
                  <span className="block text-[14px] text-muted">{role(place)}{role(place) ? 'note' : 'Note'} {participantById.get(id)?.rating ?? '—'}</span>
                </span>
                <ChevronRight size={20} className="text-muted" aria-hidden />
              </Link>
            </li>
          )
        })}
      </ul>
      {section && (
        <>
          <h2 className="mt-8 font-display text-[22px] font-bold">{section.title}</h2>
          <InfoRows rows={section.rows} />
        </>
      )}
      {!mine && versus && <Note>Une seule rencontre entre deux équipes pendant la semaine.</Note>}
    </>
  )
}
