/** Onglet « Classement » : la saison en cours, Général et Semaine (maquettes Classement, ClassementSemaine), et les saisons précédentes. */
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Share, Trophy } from 'lucide-react'
import { useAuth } from '../../state/auth'
import { useChampionship } from '../../state/championship'
import { fetchWeekSnapshots } from '../../lib/api'
import { withoutSuspended } from '../../lib/ranking'
import { EmptyState, PageLoader } from '../../components/ui'
import { hasResults, myPlace, orderStandings } from './rules'
import { seasonMonth, seasonTitle, useSeasons } from './seasons'
import { StandingsHero, UnderlineTabs } from './StandingsHero'
import { StandingsTable } from './StandingsTable'
import { WeekStandings } from './WeekStandings'
import { TeamStandings } from '../teams/TeamStandings'
import { SEASON } from '../participation/season'
import { eveningClock } from '../tonight/clock'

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

/** En bas du classement : les saisons terminées, pour revoir leur classement final. */
function PastSeasons() {
  const { tournament } = useChampionship()
  const seasons = useSeasons()?.filter((s) => s.id !== tournament?.id && s.status === 'finished')
  if (!seasons?.length) return null
  return (
    <section className="mt-8">
      <h2 className="mb-1 text-[15px] font-semibold text-muted">Saisons précédentes</h2>
      <ul>
        {seasons.map((s) => (
          <li key={s.id}>
            <Link to={`/classement/saison/${s.id}`} className="flex min-h-[52px] items-center justify-between border-t border-line text-[17px] font-semibold">
              {seasonTitle(s)}
              <span className="text-[15px] font-normal text-muted">Voir le classement</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

type Tab = 'general' | 'week' | 'teams'
/** L'onglet dans l'adresse, en français : /classement?onglet=equipes. */
const URL_OF: Record<Tab, string> = { general: '', week: 'semaine', teams: 'equipes' }
const TAB_OF: Record<string, Tab> = { semaine: 'week', equipes: 'teams' }

function CurrentStandings() {
  const { profile } = useAuth()
  const { standings, me, tournament, matches, participantById, weeks } = useChampionship()
  const prevRank = usePreviousRanks()
  const [params, setParams] = useSearchParams()
  const tab = TAB_OF[params.get('onglet') ?? ''] ?? 'general'
  const setTab = (v: Tab) => setParams(v === 'general' ? {} : { onglet: URL_OF[v] }, { replace: true })
  // L'onglet Équipes : avant la semaine des équipes (« Elles arrivent »), puis dès qu'elle est publiée.
  const withTeams = weeks.some((w) => w.kind === 'teams') || eveningClock(new Date()).date <= SEASON.teamWeekStart
  const rows = orderStandings(standings, (id) => participantById.get(id)?.rating)
  const started = hasResults(matches)
  const title = tournament ? `Classement de ${seasonMonth(tournament)}` : 'Classement'
  const shareButton = started && rows.length > 0 && (
    <Link to="/partager/classement" className="grid size-11 place-items-center rounded-full hover:bg-white/5" aria-label="Partager le classement">
      <Share size={22} />
    </Link>
  )

  const options: Array<[Tab, string]> = [['general', 'Général'], ['week', 'Semaine']]
  if (withTeams) options.push(['teams', 'Équipes'])
  const tabs = <UnderlineTabs value={tab} onChange={setTab} options={options} />
  const rules = (
    <p className="mt-4 text-center text-[13px] leading-relaxed text-faint">
      Victoire 3 pts · Nulle 1 pt · Défaite 0 pt · Sans adversaire {tournament?.bye_points ?? 0} pts. À égalité : victoires, puis
      Buchholz (points des adversaires rencontrés), puis la note.
    </p>
  )
  if (started && tab === 'week') return <><WeekStandings tabs={tabs} />{rules}</>
  if (started && tab === 'teams' && withTeams) return <TeamStandings tabs={tabs} />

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
      <PastSeasons />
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
