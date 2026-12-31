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
import { BeforeDrawCard } from '../participation/BeforeDrawCard'
import { SeasonFlow } from '../participation/SeasonFlow'
import { useSeason } from '../participation/useSeason'
import { FeeReminder } from '../fee/FeeReminder'
import { Done, Disputed, ToConfirm } from './AfterGame'
import { ChallengeScreen, GameDay, LiveScreen } from './BeforeGame'
import { LiveNow } from './EveningList'
import { RestScreen } from './Rest'
import { BetweenSeasons } from './BetweenSeasons'
import { TonightHeader, type BandTone } from './parts'
import { outcomeFor } from '../../lib/format'
import type { ChesscomGame } from '../../lib/types'
import { useTonight, type TonightMatch } from './useTonight'
import { VictoryEntrance } from '../shop/VictoryEntrance'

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
      return <><VictoryEntrance tm={tonight!} game={detectedGame} /><ToConfirm tm={tonight!} game={detectedGame} /></>
    case 'waiting':
    case 'done':
      return <><VictoryEntrance tm={tonight!} /><Done tm={tonight!} waiting={state === 'waiting'} /></>
    case 'disputed':
      return <Disputed tm={tonight!} />
  }
}

/** Moments calmes, sans bouton doré à l'écran : on peut y proposer les notifications et l'installation. */
const QUIET = new Set(['rest', 'disputed'])
/** Écrans qui commencent par un bandeau : l'en-tête s'y fond, doré ou bleu. */
const BANDED = new Set(['no-draw', 'rest', 'day', 'sent', 'expired', 'live', 'waiting', 'done', 'disputed'])

/** Couleur du bandeau d'en-tête : doré pour un défi reçu ou une victoire à confirmer. */
function bandOf(state: string, tonight: TonightMatch | null, game: ChesscomGame | undefined): BandTone | undefined {
  if (state === 'challenged') return 'gold'
  if (state === 'to-confirm' && tonight) {
    const result = game?.result_for_match ?? tonight.match.declared_result
    return result && outcomeFor(result, tonight.color) === 'win' ? 'gold' : 'night'
  }
  return BANDED.has(state) ? 'night' : undefined
}

export default function TonightPage() {
  const { loading, tournament, me } = useChampionship()
  const season = useSeason()
  const { now, state, tonight, detectedGame } = useTonight()

  if (loading) return <PageLoader />
  if (season.loading || season.error || season.step !== 'none') return <SeasonFlow season={season} />
  if (!tournament)
    return (
      <EmptyState icon={Trophy} title="Aucun championnat pour l'instant">
        L'organisateur n'a pas encore créé le championnat. Reviens bientôt !
      </EmptyState>
    )
  // La saison est finie et la suivante n'est pas encore créée.
  if (tournament.status === 'finished')
    return (
      <>
        <TonightHeader now={now} />
        <BetweenSeasons />
      </>
    )

  return (
    <>
      <TonightHeader now={now} band={me ? bandOf(state, tonight, detectedGame) : undefined} />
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
