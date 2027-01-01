/** Les pages du vote : voter (/vote), les élus (/elus), et le suivi de l'organisateur (maquette OrgaVote). */
import { useEffect, useState } from 'react'
import { Vote } from 'lucide-react'
import { EmptyState, ErrorBox, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { BigButton, Note } from '../participation/ui'
import { TEAM_COUNT } from '../teams/rules'
import { useTeamWeek } from '../teams/useTeamWeek'
import { fetchLeaders, nudgeVoters } from './api'
import { OrgaTitle } from '../organizer/parts'
import { ElectionRow } from './parts'
import { useElection, type Election } from './useElection'
import { ElectionResult, VoteScreen } from './VoteScreens'
import { hourLabel } from '../tonight/clock'

/** Une ligne par équipe, dans l'ordre du classement des équipes (la gagnante d'abord). */
function Rows({ e, leaders = [] }: { e: Election; leaders?: Array<{ team_number: number; profile_id: string }> }) {
  const { standings } = useTeamWeek()
  const order = standings.length ? standings.map((r) => r.number) : Array.from({ length: TEAM_COUNT }, (_, i) => i + 1)
  return (
    <ul className="mt-2">
      {order.map((n) => (
        <ElectionRow
          key={n}
          team={n}
          turnout={e.turnout.find((t) => t.team_number === n)}
          winner={(e.elected.find((x) => x.team_number === n) ?? leaders.find((x) => x.team_number === n))?.profile_id}
          candidates={e.allCandidates.filter((c) => c.team_number === n)}
        />
      ))}
    </ul>
  )
}

const Closed = () => <EmptyState icon={Vote} title="Pas de vote en cours">Le vote de l’élu a lieu après la semaine des équipes, jusqu’au dimanche midi.</EmptyState>

export function VotePage() {
  const e = useElection()
  if (e.loading) return <PageLoader />
  return (
    <>
      <PageHeader title="" back />
      {e.phase === 'open' && e.role !== 'none' ? <VoteScreen e={e} /> : e.phase === 'done' && e.team ? <ElectionResult e={e} /> : <Closed />}
    </>
  )
}

export function ElectedPage() {
  const { matchHours } = useChampionship()
  const e = useElection()
  if (e.loading) return <PageLoader />
  return (
    <>
      <PageHeader title="" back />
      <h1 className="font-display text-[clamp(44px,14vw,56px)] leading-none font-extrabold tracking-[-2px]">
        {e.phase === 'done' ? `${e.elected.length} élus` : 'Les élus'}
      </h1>
      <Rows e={e} />
      <Note>Ce soir à {hourLabel(matchHours.start)}, chaque élu défie une Ombre basse. L’équipe la mieux classée choisit en premier.</Note>
    </>
  )
}

export function OrgaVotePage() {
  const e = useElection()
  const { tournament } = useChampionship()
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [leaders, setLeaders] = useState<Array<{ team_number: number; profile_id: string }>>([])
  const id = tournament?.id
  useEffect(() => {
    if (id) fetchLeaders(id).then(setLeaders, () => setLeaders([]))
  }, [id, e.turnout])
  if (e.loading) return <PageLoader />
  async function nudge() {
    if (!tournament) return
    setBusy(true)
    setError(null)
    try {
      const n = await nudgeVoters(tournament.id)
      setMsg(n === 0 ? 'Tout le monde a voté.' : `${n} joueur${n > 1 ? 's' : ''} prévenu${n > 1 ? 's' : ''}.`)
    } catch (err) {
      setError(friendlyError((err as Error).message))
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="-mx-4 bg-night-800 px-5 pb-6">
        <PageHeader title="" back="/organiser" />
        <OrgaTitle>Le vote</OrgaTitle>
      </div>
      <Rows e={e} leaders={leaders} />
      <ErrorBox>{error}</ErrorBox>
      {e.phase === 'open' && (
        <BigButton onClick={() => void nudge()} disabled={busy}>
          {busy ? <Spinner className="text-night-950" /> : 'Relancer ceux qui n’ont pas voté'}
        </BigButton>
      )}
      {msg && <Note>{msg}</Note>}
      <Note>{e.phase === 'done' ? 'Le vote est fini.' : 'Fin dimanche à midi. Sans vote, le mieux classé est élu.'}</Note>
    </>
  )
}
