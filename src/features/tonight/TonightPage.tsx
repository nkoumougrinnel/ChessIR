/**
 * « Ce soir » : l'onglet d'accueil. Une seule page dont le contenu change avec le moment
 * (voir state.ts). L'inscription à la saison passe avant tout le reste.
 */
import { Link } from 'react-router-dom'
import { Crown, Trophy, UserPlus } from 'lucide-react'
import { useChampionship } from '../../state/championship'
import { EmptyState, PageLoader } from '../../components/ui'
import { InstallCard } from '../../components/InstallCard'
import { PushCard } from '../../components/PushCard'
import { isCrownTournament } from '../../lib/phases'
import HomePage from '../../pages/HomePage'
import { BeforeDrawCard } from '../participation/BeforeDrawCard'
import { SeasonFlow } from '../participation/SeasonFlow'
import { useSeason } from '../participation/useSeason'
import { FeeReminder } from '../fee/FeeReminder'
import { Done, Disputed, ToConfirm } from './AfterGame'
import { ChallengeScreen, GameDay, LiveScreen } from './BeforeGame'
import { LiveNow } from './EveningList'
import { RestScreen } from './Rest'
import { TonightHeader } from './parts'
import { useTonight } from './useTonight'

function Screen() {
  const { me, tournament } = useChampionship()
  const { state, tonight, challenge, detectedGame, clock, now } = useTonight()
  const season = useSeason()

  if (!me) {
    if (season.isKing)
      return (
        <EmptyState icon={Crown} title="Tu es le Roi">
          Tu ne joues pas le classement : les 12 Ombres te défient du 29 au 31 janvier.{' '}
          <Link to="/ombres" className="text-gold-300 underline">Voir les Ombres</Link>
        </EmptyState>
      )
    return (
      <>
        <EmptyState icon={UserPlus} title="Pas encore inscrit">
          {tournament?.status === 'finished'
            ? 'Ton compte est prêt. La prochaine saison arrive bientôt.'
            : `Ton compte est prêt. Les inscriptions à « ${tournament?.name} » ne sont pas encore ouvertes.`}
        </EmptyState>
        <LiveNow />
      </>
    )
  }

  switch (state) {
    case 'no-draw':
      return <BeforeDrawCard />
    case 'rest':
      return <RestScreen />
    case 'day':
    case 'hour':
    case 'late':
      return <GameDay tm={tonight!} phase={state} minutes={clock.minutes} />
    case 'sent':
    case 'challenged':
    case 'expired':
      return <ChallengeScreen tm={tonight!} challenge={challenge!} kind={state} now={now} />
    case 'live':
      return <LiveScreen tm={tonight!} challenge={challenge!} now={now} />
    case 'to-confirm':
      return <ToConfirm tm={tonight!} game={detectedGame} />
    case 'waiting':
    case 'done':
      return <Done tm={tonight!} waiting={state === 'waiting'} />
    case 'disputed':
      return <Disputed tm={tonight!} />
  }
}

/** Moments calmes, sans bouton doré à l'écran : on peut y proposer les notifications et l'installation. */
const QUIET = new Set(['no-draw', 'rest', 'waiting', 'done', 'disputed'])

export default function TonightPage() {
  const { loading, tournament, me } = useChampionship()
  const season = useSeason()
  const { now, state } = useTonight()

  if (loading) return <PageLoader />
  if (season.loading || season.error || season.step !== 'none') return <SeasonFlow season={season} />
  if (!tournament)
    return (
      <EmptyState icon={Trophy} title="Aucun championnat pour l'instant">
        L'organisateur n'a pas encore créé le championnat. Reviens bientôt !
      </EmptyState>
    )
  // Le palmarès de décembre garde son accueil tant que janvier n'est pas créé.
  if (isCrownTournament(tournament)) return <HomePage />

  return (
    <>
      <TonightHeader now={now} />
      <Screen />
      {(!me || QUIET.has(state)) && (
        <div className="mt-8 space-y-3">
          {me && <PushCard placement="home" />}
          <InstallCard dismissible />
        </div>
      )}
      {me && <FeeReminder />}
    </>
  )
}
