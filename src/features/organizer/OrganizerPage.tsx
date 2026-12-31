/** Onglet Organiser : la soirée en chiffres, les tickets à envoyer, puis les outils (maquette Organiser). */
import { Link } from 'react-router-dom'
import { cx } from '../../components/ui'
import { useChampionship } from '../../state/championship'
import { useTicketNight } from '../tickets/useTicketNight'
import { nightName, ticketsTitle, whenLabel } from '../tickets/rules'
import { useEveningMatches } from '../tonight/useTonight'
import { ToSettle } from './ToSettle'
import { usePlayers } from './usePlayers'
import { SEASON } from '../participation/season'
import { eveningClock } from '../tonight/clock'
import { NIGHT_OFFSETS, TEAM_COUNT } from '../teams/rules'
import { useTeamWeek } from '../teams/useTeamWeek'
import { VoteBlock } from '../election/VoteBlock'
import { KingBlock } from '../king/OrgaKing'
import { PodiumBlock } from '../podium/PodiumBlock'

/** Les outils de la maquette Organiser, dans son ordre. */
const TOOLS: Array<{ to: string; title: string; sub: string }> = [
  { to: '/organiser/matchs', title: 'Matchs', sub: 'Voir et corriger' },
  { to: '/organiser/tirage', title: 'Tirage', sub: 'Publier la semaine' },
  { to: '/organiser/joueurs', title: 'Joueurs', sub: 'Inscrire, aider' },
  { to: '/organiser/cotisations', title: 'Cotisations', sub: 'Qui a payé' },
  { to: '/organiser/recompenses', title: 'Récompenses', sub: 'Badges et titres' },
  { to: '/organiser/fonctions', title: 'Fonctions', sub: 'Allumer, éteindre' },
  { to: '/organiser/saison', title: 'Saison', sub: 'Règles et réglages' },
  { to: '/organiser/decisions', title: 'Décisions', sub: 'Tout est tracé' },
]

const MEETINGS_TOOL = { to: '/organiser/rencontres', title: 'Rencontres', sub: `${NIGHT_OFFSETS.length} soirs` }
/** La semaine des équipes va du dimanche au samedi : 6 jours après le premier. */
const LAST_TEAM_DAY = 6
const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)

function Stat({ value, label, alert }: { value: number; label: string; alert?: boolean }) {
  return (
    <div>
      <p className={cx('font-display text-[44px] leading-none font-extrabold', alert && 'text-gold-400')}>{value}</p>
      <p className="mt-2 text-[15px] text-muted">{label}</p>
    </div>
  )
}

function TicketsBlock() {
  const night = useTicketNight()
  const active = useChampionship().tournament?.status === 'active'
  const teamWeek = useTeamWeek().week
  // Hors saison, le bloc Saison porte le seul bouton doré ; pendant la semaine des équipes, aucun duel.
  const inTeamWeek = !!teamWeek && !!night.date && night.date >= teamWeek.start_date && night.date <= addDays(teamWeek.start_date, LAST_TEAM_DAY)
  if (!active || inTeamWeek || night.error || !night.candidates || !night.sent) return null
  const proposed = night.candidates.filter((c) => c.proposed).length
  const sent = night.sent.length
  return (
    <section className="border-b border-line py-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[18px] font-semibold">
          {sent > 0 ? `Tickets envoyés pour ${whenLabel(night.date, night.today)}` : ticketsTitle(proposed, night.date, night.today)}
        </h2>
        <span className="shrink-0 text-[16px] text-muted">{nightName(night.date)}</span>
      </div>
      {sent > 0 ? (
        <Link to="/organiser/tickets" className="mt-2 inline-flex min-h-11 items-center text-[16px] font-medium underline underline-offset-4">
          Voir les {sent} ticket{sent > 1 ? 's' : ''}
        </Link>
      ) : proposed > 0 ? (
        <Link to="/organiser/tickets" className="btn-gold mt-4 h-12 w-full rounded-[12px] text-[17px]">
          Vérifier et envoyer
        </Link>
      ) : (
        <p className="mt-1 text-[15px] text-muted">Personne n'a assez de victoires pour un ticket.</p>
      )}
    </section>
  )
}

/** La veille de la semaine des équipes : les former et les publier, avant le dimanche midi (maquette OrganiserEquipes). */
function TeamsBlock() {
  const { tournament } = useChampionship()
  const { loading, week } = useTeamWeek()
  const today = eveningClock(new Date()).date
  if (loading || week || tournament?.status !== 'active' || today < SEASON.teamsFormedOn || today > SEASON.teamWeekStart) return null
  return (
    <section className="border-b border-line py-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[18px] font-semibold">{TEAM_COUNT} équipes à former</h2>
        <span className="shrink-0 text-[16px] text-muted">{today < SEASON.teamWeekStart ? 'Avant demain midi' : 'Avant midi'}</span>
      </div>
      <Link to="/organiser/equipes" className="btn-gold mt-4 h-12 w-full rounded-[12px] text-[17px]">Vérifier et publier</Link>
    </section>
  )
}

/** Sans saison en cours, la première chose à faire : la créer, ou finir de la préparer. */
function SeasonBlock() {
  const { tournament } = useChampionship()
  if (tournament?.status === 'active') return null
  const draft = tournament?.status === 'draft'
  return (
    <section className="border-b border-line py-5">
      <h2 className="text-[18px] font-semibold">{draft ? `« ${tournament.name} » en préparation` : 'Pas de saison en cours'}</h2>
      <p className="mt-1 text-[15px] text-muted">{draft ? 'Publie les Ombres, ouvre les inscriptions, puis lance-la.' : 'Crée la saison du mois pour ouvrir les inscriptions.'}</p>
      <Link to="/organiser/saison" className="btn-gold mt-4 h-12 w-full rounded-[12px] text-[17px]">
        {draft ? 'Préparer la saison' : 'Créer la saison'}
      </Link>
    </section>
  )
}

export default function OrganizerPage() {
  const { live, upcoming, finished } = useEveningMatches()
  const { free } = usePlayers()
  const teamWeek = useTeamWeek().week
  const subOf = (t: (typeof TOOLS)[number]) => (t.to === '/organiser/joueurs' && free.length > 0 ? `${free.length} à inscrire` : t.sub)
  // Pendant la semaine des équipes, Rencontres remplace Tirage (maquette OrganiserEquipes).
  const tools = TOOLS.map((t) => (t.to === '/organiser/tirage' && teamWeek?.status === 'active' ? MEETINGS_TOOL : t))
  const disputed = finished.filter((m) => m.status === 'disputed').length
  return (
    <div className="pb-6">
      <div className="-mx-4 bg-night-800 px-5 pt-14 pb-8">
        <h1 className="font-display text-[clamp(48px,16vw,64px)] leading-none font-extrabold tracking-[-2.5px]">La soirée</h1>
        <div className="mt-8 grid grid-cols-4 gap-2">
          <Stat value={finished.length - disputed} label="terminés" />
          <Stat value={live.length} label="en direct" />
          <Stat value={upcoming.length} label="pas lancé" alert={upcoming.length > 0} />
          <Stat value={disputed} label="contesté" alert={disputed > 0} />
        </div>
      </div>
      <SeasonBlock />
      <ToSettle />
      <TeamsBlock />
      <VoteBlock />
      <KingBlock />
      <PodiumBlock />
      <TicketsBlock />
      <h2 className="mt-7 font-display text-[24px] font-bold">Gérer</h2>
      <div className="mt-4 grid grid-cols-2 gap-3">
        {tools.map((t) => (
          <Link key={t.to} to={t.to} className="min-h-[72px] rounded-[14px] bg-night-800 px-4 py-3 hover:bg-night-700">
            <p className="text-[17px] font-semibold">{t.title}</p>
            <p className="text-[15px] text-muted">{subOf(t)}</p>
          </Link>
        ))}
      </div>
    </div>
  )
}
