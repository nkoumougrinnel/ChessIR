/** Organisateur : les rencontres d'équipes du soir, leur score et ce qui reste à jouer (maquette OrgaRencontres). */
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox, PageHeader, PageLoader, Spinner, useToast } from '../../components/ui'
import { eveningClock, hourLabel } from '../tonight/clock'
import { teamName } from '../teams/rules'
import type { Meeting } from '../teams/meetings'
import { useTeamWeek } from '../teams/useTeamWeek'
import { nudgeMatch } from './api'
import { InfoLink, OrgaTitle } from './parts'
import { dayLabel } from './rules'
import { useHoursOn } from '../tonight/useHours'

/** « 1 – 0,5 » : les demi-points à la française. */
const pts = (n: number) => String(n).replace('.', ',')

/** Le soir à suivre : celui d'aujourd'hui, sinon le prochain, sinon le dernier. */
function nightOf(dates: string[], today: string): string | null {
  return dates.find((d) => d === today) ?? dates.find((d) => d > today) ?? dates[dates.length - 1] ?? null
}

/** Ce qu'il faut savoir d'une rencontre, en une ligne : échiquiers vides, parties à jouer. */
function meetingLine(m: Meeting): string {
  const empty = m.boards.filter((b) => !b.home || !b.away)
  // Parties créées pas encore validées (la 3e n'existe que si l'échiquier est à 1 – 1).
  const left = m.boards.reduce((s, b) => s + b.legIds.filter((id, i) => id !== null && !b.legs[i]?.result).length, 0)
  const emptyText = empty.length === 1 ? `${empty[0].board}e échiquier vide, 1 – 1` : empty.length > 1 ? `${empty.length} échiquiers vides` : ''
  const leftText = left === 0 ? 'Terminée' : `${left} partie${left > 1 ? 's' : ''} à jouer`
  return emptyText ? `${emptyText}. ${leftText}` : leftText
}

export default function MeetingsPage() {
  const { hoursOn } = useHoursOn()
  const { loading, matches, reload } = useChampionship()
  const { loading: teamsLoading, week, meetings } = useTeamWeek()
  const { toast, toastNode } = useToast()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (loading || teamsLoading) return <PageLoader />
  const back = <PageHeader title="" back="/organiser" />
  const today = eveningClock(new Date()).date
  const date = nightOf([...new Set(meetings.map((m) => m.date))].sort(), today)
  if (!week || !date) return <>{back}<OrgaTitle>Rencontres</OrgaTitle><p className="mt-3 text-[17px] text-muted">La semaine des équipes n’est pas encore publiée.</p></>

  const tonight = meetings.filter((m) => m.date === date)
  const legIds = tonight.flatMap((m) => m.boards.flatMap((b) => b.legIds)).filter((id): id is string => id !== null)
  const legs = matches.filter((x) => legIds.includes(x.id))
  const done = legs.filter((x) => x.status === 'validated').length
  // Relancer un échiquier une seule fois : sa première partie pas encore lancée.
  const toNudge = tonight.flatMap((m) => m.boards.map((b) => b.legIds.find((id) => id && legs.find((x) => x.id === id)?.status === 'scheduled'))).filter((id): id is string => !!id)

  async function nudgeAll() {
    setBusy(true)
    setError(null)
    try {
      for (const id of toNudge) await nudgeMatch(id)
      await reload()
      toast('Les joueurs qui n’ont pas joué sont relancés')
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="pb-6">
      <div className="-mx-4 bg-night-800 px-5 pb-6">
        {back}
        <OrgaTitle>{dayLabel(date)}</OrgaTitle>
      </div>
      <ul className="mt-5 space-y-3">
        {tonight.map((m) => {
          return (
            <li key={`${m.home}-${m.away}`} className="rounded-[16px] bg-night-800 px-4 py-4">
              <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-[18px] font-semibold">
                <span>{teamName(m.home)}</span>
                <span className="font-display text-[24px]">{pts(m.score.home)} – {pts(m.score.away)}</span>
                <span className="text-right">{teamName(m.away)}</span>
              </div>
              <div className="mt-2 flex items-center justify-between gap-3 text-[16px]">
                <span className="text-muted">{meetingLine(m)}</span>
                <Link to="/organiser/matchs" className="inline-flex min-h-11 shrink-0 items-center underline underline-offset-4">Voir</Link>
              </div>
            </li>
          )
        })}
      </ul>
      <div className="mt-5 border-b border-line">
        <InfoLink label="Parties finies" value={`${done} sur ${legs.length}`} />
        <InfoLink label="Limite" value={hourLabel(hoursOn(date).deadline)} />
      </div>
      <ErrorBox>{error}</ErrorBox>
      {date === today && toNudge.length > 0 && (
        <button type="button" onClick={() => void nudgeAll()} disabled={busy} className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">
          {busy ? <Spinner className="text-night-950" /> : 'Relancer ceux qui n’ont pas joué'}
        </button>
      )}
      {toastNode}
    </div>
  )
}
