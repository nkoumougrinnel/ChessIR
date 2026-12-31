/** L'écran d'inscription à montrer sur l'Accueil, selon l'étape du joueur. */
import { ErrorBox, PageLoader } from '../../components/ui'
import { JoinScreen } from './JoinScreen'
import { PendingScreen, WelcomeInScreen } from './JoinedScreen'
import { NewsScreen } from './NewsScreen'
import { PhoneScreen } from './PhoneScreen'
import type { Season } from './useSeason'

export function SeasonFlow({ season }: { season: Season }) {
  if (season.loading) return <PageLoader />
  if (season.error) return <div className="pt-10"><ErrorBox>Impossible de charger ta saison. Vérifie ta connexion puis rouvre l'app.</ErrorBox></div>
  switch (season.step) {
    case 'news':
      return <NewsScreen onContinue={season.dismissNews} />
    case 'phone':
      return <PhoneScreen onSaved={season.refresh} />
    case 'join':
      return <JoinScreen returning={!!season.details?.is_returning} previousRank={season.details?.previous_rank ?? null} onJoined={season.refresh} />
    case 'welcome':
      return <WelcomeInScreen onStart={season.dismissWelcome} />
    case 'pending':
      return <PendingScreen />
    default:
      return null
  }
}
