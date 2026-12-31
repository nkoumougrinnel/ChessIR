/** Onglet « Classement » : la saison en cours, Général et Semaine (maquettes Classement, ClassementSemaine). */
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Share, Trophy } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { fetchWeekSnapshots } from '../../lib/api'
import { withoutSuspended } from '../../lib/ranking'
import { EmptyState, PageLoader } from '../../components/ui'
import { hasResults, myPlace, orderStandings } from './rules'
import { seasonMonth } from './seasons'
import { StandingsHero, UnderlineTabs } from './StandingsHero'
import { StandingsTable } from './StandingsTable'
import { WeekStandings } from './WeekStandings'

/** Places de la dernière semaine clôturée, pour les flèches ▲ ▼. */
function usePreviousRanks() {
  const { weeks, activeWeek, participants } = useChampionship()
  const closed = weeks.filter((w) => w.status === 'closed')
  const ref = activeWeek ? closed[0] : closed[1]
  const [ranks, setRanks] = useState<Map<string, number>>(new Map())
  useEffect(() => {
    if (!ref) return setRanks(new Map())
    const suspended = (id: string) => participants.find((p) => p.id === id)?.status === 'suspended'
    fetchWeekSnapshots(ref.id)
      .then((s) => setRanks(new Map(withoutSuspended(s, suspended).map((x) => [x.participant_id, x.rank]))))
      .catch(() => setRanks(new Map()))
  }, [ref?.id, participants])
  return ranks
}

function CurrentStandings() {
  const { profile } = useAuth()
  const { standings, me, tournament, matches, participantById } = useChampionship()
  const prevRank = usePreviousRanks()
  const [tab, setTab] = useState<'general' | 'week'>('general')
  const rows = orderStandings(standings, (id) => participantById.get(id)?.rating)
  const started = hasResults(matches)
  const title = tournament ? `Classement de ${seasonMonth(tournament)}` : 'Classement'
  const shareButton = started && rows.length > 0 && (
    <Link to="/partager/classement" className="grid size-11 place-items-center rounded-full hover:bg-white/5" aria-label="Partager le classement">
      <Share size={22} />
    </Link>
  )

  // L'onglet Équipes revient au lot 4.
  const tabs = <UnderlineTabs value={tab} onChange={setTab} options={[['general', 'Général'], ['week', 'Semaine']]} />
  const rules = (
    <p className="mt-4 text-center text-[13px] leading-relaxed text-faint">
      Victoire 3 pts · Nulle 1 pt · Défaite 0 pt · Sans adversaire {tournament?.bye_points ?? 0} pts. À égalité : victoires, puis
      Buchholz (points des adversaires rencontrés), puis la note.
    </p>
  )
  if (started && tab === 'week') return <><WeekStandings tabs={tabs} />{rules}</>

  return (
    <>
      <StandingsHero title={title} place={started ? myPlace(rows, me?.id) : null} right={shareButton} />
      {!started ? (
        <EmptyState icon={Trophy} title="Le classement arrive au premier résultat">
          Dès qu'un match est validé, chacun prend sa place. Victoire 3 points, nulle 1, défaite 0.
        </EmptyState>
      ) : (
        <>
          {tabs}
          <StandingsTable rows={rows} myProfileId={profile?.id} prevRank={prevRank} />
          {rules}
        </>
      )}
    </>
  )
}

export default function StandingsPage() {
  const { loading, tournament } = useChampionship()
  if (loading) return <PageLoader />
  if (!tournament)
    return (
      <>
        <EmptyState icon={Trophy} title="Pas encore de classement">L'organisateur n'a pas encore créé le championnat.</EmptyState>
        </>
    )
  return <CurrentStandings />
}
