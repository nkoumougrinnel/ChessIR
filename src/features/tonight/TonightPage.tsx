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
import { OffDraw } from '../fee/OffDraw'
import { isOffDraw } from '../fee/rules'
import { useMyFee } from '../fee/useMyFee'
import { SEASON } from '../participation/season'
import { eveningClock } from './clock'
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
import { useShadows } from '../shadows/useShadows'
import { isHighPlace } from '../shadows/rules'
import { maskMoment } from '../tickets/duel'
import { TeamTonight } from '../teams/TeamTonight'
import { useElection } from '../election/useElection'
import { ElectionTonight, electionMoment } from '../election/ElectionTonight'
import { useTitleNight } from '../titles/useTitleNight'
import { useKing } from '../king/useKing'
import { KingTonight, kingMoment } from '../king/KingTonight'
import { usePodium } from '../podium/usePodium'
import { PodiumTonight } from '../podium/PodiumTonight'
import { TitleChoiceCard, TitleTonight, titleMoment } from '../titles/TitleTonight'
import { FinalResultScreen, FinalWeekScreen } from '../finale/FinaleScreens'
import { FINAL_WEEK } from '../finale/rules'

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
      return clock.date === FINAL_WEEK.monday ? <FinalWeekScreen /> : <RestScreen />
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
      // Le dernier match général validé : ma place et mon bilan du mois (maquette FinGeneral).
      if (state === 'done' && isLastGeneral(tonight!)) return <><VictoryEntrance tm={tonight!} /><FinalResultScreen /></>
      return <><VictoryEntrance tm={tonight!} /><Done tm={tonight!} waiting={state === 'waiting'} /></>
    case 'disputed':
      return <Disputed tm={tonight!} />
  }
}

/** Le dernier match du classement général, le jeudi 28. */
const isLastGeneral = (tm: TonightMatch) => tm.match.stage === null && tm.round.play_date === FINAL_WEEK.lastMatchDate

/** Moments calmes, sans bouton doré à l'écran : on peut y proposer les notifications et l'installation. */
const QUIET = new Set(['rest', 'disputed'])
/** Écrans qui commencent par un bandeau : l'en-tête s'y fond, doré ou bleu. */
const BANDED = new Set(['no-draw', 'rest', 'day', 'sent', 'expired', 'live', 'waiting', 'done', 'disputed'])

/**
 * Couleur du bandeau d'en-tête : doré pour un défi reçu ou une victoire à confirmer.
 * Le défi d'une Ombre haute a son propre bandeau, qui passe sous l'en-tête.
 */
function bandOf(state: string, tonight: TonightMatch | null, game: ChesscomGame | undefined, highChallenger: boolean): BandTone | undefined {
  if (state === 'challenged') return highChallenger ? undefined : 'gold'
  if (state === 'to-confirm' && tonight) {
    const result = game?.result_for_match ?? tonight.match.declared_result
    return result && outcomeFor(result, tonight.color) === 'win' ? 'gold' : 'night'
  }
  return BANDED.has(state) ? 'night' : undefined
}

export default function TonightPage() {
  const { loading, tournament, me, profileOf, weeks } = useChampionship()
  const season = useSeason()
  const { now, state, tonight, detectedGame, clock } = useTonight()
  const { rows } = useShadows()
  const opponentPlace = rows.find((r) => r.profile_id === profileOf(tonight?.opponentId ?? '')?.id)?.place ?? null
  const highChallenger = opponentPlace != null && isHighPlace(opponentPlace)
  const fee = useMyFee()
  const election = useElection()
  const titleNight = useTitleNight()
  const king = useKing()
  const podium = usePodium()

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

  // Fin de saison : le podium, une fois publié.
  if (podium.published) return <PodiumTonight p={podium} now={now} />

  // Fin de saison : les combats du Roi (29–31).
  const kMoment = kingMoment(king, state)
  if (kMoment) return <KingTonight k={king} moment={kMoment} />

  // Fin de saison : les duels des élus (dimanche) et des titres (mercredi).
  const tMoment = me ? titleMoment(titleNight, state, tonight) : null
  if (tMoment) return <TitleTonight n={titleNight} moment={tMoment} tonight={tonight} now={now} team={election.team} />

  // Après la semaine des équipes : le vote de l'élu, puis son résultat.
  if (me?.team_id && electionMoment(election, now)) return <ElectionTonight e={election} now={now} />

  // Semaine des équipes publiée : mes soirs d'équipe, avec deux (ou trois) parties par soir.
  if (me?.team_id && weeks.some((w) => w.kind === 'teams' && w.status === 'active'))
    return (
      <>
        <TonightHeader now={now} band="night" />
        <TeamTonight />
        <TitleChoiceCard n={titleNight} />
        <FeeReminder />
      </>
    )

  const maskScreen = state === 'done' && !!tonight && !!maskMoment(tonight.match, tonight.color)
  // Sans match à jouer, un joueur qui n'a pas payé à temps voit d'abord qu'il est hors tirage.
  if (me && (state === 'rest' || state === 'no-draw') && !fee.loading && isOffDraw(fee.step, eveningClock(new Date(now)).date, SEASON.returningPayByDate)) return <OffDraw />

  return (
    <>
      {/* Les moments du masque s'affichent en plein écran, sans en-tête (maquettes NouveauMasque, MasquePerdu, MasqueGarde). */}
      {!maskScreen && (
        <TonightHeader now={now} band={me ? bandOf(state, tonight, detectedGame, highChallenger) : undefined} />
      )}
      <Screen />
      <TitleChoiceCard n={titleNight} />
      {(!me || (QUIET.has(state) && clock.date !== FINAL_WEEK.monday)) && (
        <div className="mt-8 space-y-3">
          {me && <PushCard placement="home" />}
          <InstallCard dismissible />
        </div>
      )}
      {me && !maskScreen && <FeeReminder />}
    </>
  )
}
