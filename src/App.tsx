import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { organizerRoutes } from './features/organizer/routes'
import { AuthProvider, useAuth } from './state/auth'
import { ChampionshipProvider, useChampionship } from './state/championship'
import { hideSplash } from './lib/splash'
import { UpdateBanner } from './components/UpdateBanner'
import { authLink, isConfigured, supabase } from './lib/supabase'
import Layout from './components/Layout'
import { PageLoader } from './components/ui'
import AuthPage from './pages/AuthPage'
import TonightPage from './features/tonight/TonightPage'
import EveningMatchesPage from './features/tonight/EveningList'
import { ContestPage, DeclarePage } from './features/tonight/ResultForms'
import MatchSheetPage from './features/match/MatchSheetPage'
import DecisionPage from './features/match/DecisionPage'
import { EditChesscomPage, EditNamePage, EditWhatsAppPage } from './features/me/EditField'
import InstallPage from './features/install/InstallPage'
import MyMatchesPage from './features/me/MyMatchesPage'
import MePage from './features/me/MePage'
import SettingsPage from './features/me/SettingsPage'
import FeePage from './features/fee/FeePage'
import StandingsPage from './features/standings/StandingsPage'
import PastStandingsPage from './features/standings/PastStandingsPage'
import PlayerPage from './features/players/PlayerPage'
import { EditPhotoPage } from './features/me/EditPhoto'
import NotificationsPage from './features/notifications/NotificationsPage'
import ResetPasswordPage, { RESET_PATH, mustChangePassword } from './pages/ResetPasswordPage'
import RulesPage from './features/participation/RulesPage'
import ShadowsPage from './features/shadows/ShadowsPage'
import ShadowPage from './features/shadows/ShadowPage'
import { FeatureGate } from './components/FeatureGate'

const TicketPage = lazy(() => import('./features/tickets/TicketPage'))
const TokensPage = lazy(() => import('./features/tokens/TokensPage'))
const DuelPage = lazy(() => import('./features/bets/DuelPage'))
const DistinctionsPage = lazy(() => import('./features/distinctions/DistinctionsPage'))
const ShareMatchPage = lazy(() => import('./features/share/MatchShares').then((m) => ({ default: m.ShareMatchPage })))
const ShareResultPage = lazy(() => import('./features/share/MatchShares').then((m) => ({ default: m.ShareResultPage })))
const ShareMaskPage = lazy(() => import('./features/share/PlayerShares').then((m) => ({ default: m.ShareMaskPage })))
const ShareDistinctionPage = lazy(() => import('./features/share/PlayerShares').then((m) => ({ default: m.ShareDistinctionPage })))
const ShareMonthPage = lazy(() => import('./features/share/PlayerShares').then((m) => ({ default: m.ShareMonthPage })))
const ShareStandingsPage = lazy(() => import('./features/share/BoardShares').then((m) => ({ default: m.ShareStandingsPage })))
const ShareDrawPage = lazy(() => import('./features/share/BoardShares').then((m) => ({ default: m.ShareDrawPage })))
const ShareMeetingPage = lazy(() => import('./features/share/TeamShares').then((m) => ({ default: m.ShareMeetingPage })))
const ShareWeekPage = lazy(() => import('./features/share/TeamShares').then((m) => ({ default: m.ShareWeekPage })))
const TeamPage = lazy(() => import('./features/teams/TeamPage'))
const ProgramPage = lazy(() => import('./features/teams/ProgramPage').then((m) => ({ default: m.ProgramPage })))
const MeetingPage = lazy(() => import('./features/teams/ProgramPage').then((m) => ({ default: m.MeetingPage })))
const VotePage = lazy(() => import('./features/election/ElectionPages').then((m) => ({ default: m.VotePage })))
const ElectedPage = lazy(() => import('./features/election/ElectionPages').then((m) => ({ default: m.ElectedPage })))
const TitleChoicePage = lazy(() => import('./features/titles/ChoicePage'))
const TitleNightPage = lazy(() => import('./features/titles/NightList'))
const PodiumPage = lazy(() => import('./features/podium/PodiumPage'))
const SharePodiumPage = lazy(() => import('./features/podium/SharePodiumPage'))
const PrizePage = lazy(() => import('./features/podium/PrizePage'))
const KingPage = lazy(() => import('./features/king/KingLive'))
const ShopPage = lazy(() => import('./features/shop/ShopPage'))
const ItemPage = lazy(() => import('./features/shop/ItemPage'))
const PostponePage = lazy(() => import('./features/shop/PostponePage'))

/** Retire l'écran de lancement quand la session et les données du championnat sont chargées. */
function SplashGate() {
  const { session, loading: authLoading } = useAuth()
  const { loading } = useChampionship()
  useEffect(() => {
    if (!authLoading && (!session || !loading)) hideSplash()
  }, [authLoading, session, loading])
  return null
}

/**
 * Lien de réinitialisation arrivé ailleurs que sur la bonne page (ex. « Site URL » de
 * Supabase) : on emmène quand même l'utilisateur choisir son nouveau mot de passe.
 */
function RecoveryRedirect() {
  const navigate = useNavigate()
  const location = useLocation()
  useEffect(() => {
    if (authLink.recovery && location.pathname !== RESET_PATH) navigate(RESET_PATH, { replace: true })
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') navigate(RESET_PATH, { replace: true })
    })
    return () => data.subscription.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <PageLoader />
  if (!session) return <Navigate to="/connexion" replace state={{ from: location.pathname }} />
  // Entré avec un mot de passe provisoire : il choisit le sien avant tout le reste.
  if (mustChangePassword(session.user)) return <Navigate to={RESET_PATH} replace />
  return <>{children}</>
}

/** Garde d'interface uniquement : les droits réels sont vérifiés par Supabase (RLS + fonctions). */
function RequireAdmin({ children }: { children: ReactNode }) {
  const { profile, loading } = useAuth()
  if (loading) return <PageLoader />
  if (profile?.role !== 'admin') return <Navigate to="/" replace />
  return <>{children}</>
}

function MissingConfig() {
  return (
    <div className="mx-auto max-w-md p-6 pt-20 text-center">
      <h1 className="title mb-3">Configuration manquante</h1>
      <p className="text-muted">
        Copiez <code>.env.example</code> en <code>.env</code> et renseignez <code>VITE_SUPABASE_URL</code> et{' '}
        <code>VITE_SUPABASE_ANON_KEY</code> (voir README).
      </p>
    </div>
  )
}

/** Un écran de l'organisateur : réservé à l'administrateur, chargé à la demande. */
const orga = (page: ReactNode) => (
  <RequireAdmin>
    <Suspense fallback={<PageLoader />}>{page}</Suspense>
  </RequireAdmin>
)

export default function App() {
  if (!isConfigured) {
    hideSplash()
    return <MissingConfig />
  }
  return (
    <BrowserRouter>
      <AuthProvider>
        <ChampionshipProvider>
          <SplashGate />
          <RecoveryRedirect />
          <UpdateBanner />
          <Routes>
            <Route path="/connexion" element={<AuthPage />} />
            <Route path={RESET_PATH} element={<ResetPasswordPage />} />
            <Route
              element={
                <RequireAuth>
                  <Layout />
                </RequireAuth>
              }
            >
              <Route index element={<TonightPage />} />
              <Route path="ce-soir/matchs" element={<EveningMatchesPage />} />
              <Route path="matchs" element={<MyMatchesPage />} />
              <Route path="matchs/:id" element={<MatchSheetPage />} />
              <Route path="matchs/:id/decision" element={<DecisionPage />} />
              <Route path="matchs/:id/declarer" element={<DeclarePage />} />
              <Route path="matchs/:id/contester" element={<ContestPage />} />
              <Route path="classement" element={<StandingsPage />} />
              <Route path="classement/saison/:id" element={<PastStandingsPage />} />
              <Route path="profil" element={<MePage />} />
              <Route path="profil/reglages" element={<SettingsPage />} />
              <Route path="cotisation" element={<FeePage />} />
              <Route path="profil/photo" element={<EditPhotoPage />} />
              <Route path="profil/nom" element={<EditNamePage />} />
              <Route path="profil/chesscom" element={<EditChesscomPage />} />
              <Route path="profil/whatsapp" element={<EditWhatsAppPage />} />
              <Route path="profil/recompenses" element={<Suspense fallback={<PageLoader />}><DistinctionsPage /></Suspense>} />
              <Route path="joueurs/:participantId" element={<PlayerPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="installer" element={<InstallPage />} />
              <Route path="regles" element={<RulesPage />} />
              <Route path="ombres" element={<ShadowsPage />} />
              <Route path="ombres/:place" element={<ShadowPage />} />
              <Route path="ticket" element={<Suspense fallback={<PageLoader />}><TicketPage /></Suspense>} />
              <Route path="jetons" element={<Suspense fallback={<PageLoader />}><TokensPage /></Suspense>} />
              <Route path="duels/:id" element={<Suspense fallback={<PageLoader />}><DuelPage /></Suspense>} />
              <Route path="partager/match/:id" element={<Suspense fallback={<PageLoader />}><ShareMatchPage /></Suspense>} />
              <Route path="partager/resultat/:id" element={<Suspense fallback={<PageLoader />}><ShareResultPage /></Suspense>} />
              <Route path="partager/masque" element={<Suspense fallback={<PageLoader />}><ShareMaskPage /></Suspense>} />
              <Route path="partager/distinction/:id" element={<Suspense fallback={<PageLoader />}><ShareDistinctionPage /></Suspense>} />
              <Route path="partager/mois" element={<Suspense fallback={<PageLoader />}><ShareMonthPage /></Suspense>} />
              <Route path="partager/podium" element={<Suspense fallback={<PageLoader />}><SharePodiumPage /></Suspense>} />
              <Route path="partager/classement" element={<Suspense fallback={<PageLoader />}><ShareStandingsPage /></Suspense>} />
              <Route path="equipe" element={<Suspense fallback={<PageLoader />}><TeamPage /></Suspense>} />
              <Route path="equipes/programme" element={<Suspense fallback={<PageLoader />}><ProgramPage /></Suspense>} />
              <Route path="equipes/:number" element={<Suspense fallback={<PageLoader />}><TeamPage /></Suspense>} />
              <Route path="rencontres/:night/:home" element={<Suspense fallback={<PageLoader />}><MeetingPage /></Suspense>} />
              <Route path="partager/rencontre/:night/:home" element={<Suspense fallback={<PageLoader />}><ShareMeetingPage /></Suspense>} />
              <Route path="partager/semaine" element={<Suspense fallback={<PageLoader />}><ShareWeekPage /></Suspense>} />
              <Route path="vote" element={<Suspense fallback={<PageLoader />}><VotePage /></Suspense>} />
              <Route path="elus" element={<Suspense fallback={<PageLoader />}><ElectedPage /></Suspense>} />
              <Route path="duels-fin/:round" element={<Suspense fallback={<PageLoader />}><TitleNightPage /></Suspense>} />
              <Route path="duels-fin/:round/choix" element={<Suspense fallback={<PageLoader />}><TitleChoicePage /></Suspense>} />
              <Route path="podium" element={<Suspense fallback={<PageLoader />}><PodiumPage /></Suspense>} />
              <Route path="prix" element={<Suspense fallback={<PageLoader />}><PrizePage /></Suspense>} />
              <Route path="roi" element={<Suspense fallback={<PageLoader />}><KingPage /></Suspense>} />
              <Route path="boutique" element={<FeatureGate feature="shop"><Suspense fallback={<PageLoader />}><ShopPage /></Suspense></FeatureGate>} />
              <Route path="boutique/:item" element={<FeatureGate feature="shop"><Suspense fallback={<PageLoader />}><ItemPage /></Suspense></FeatureGate>} />
              <Route path="reporter/:matchId" element={<Suspense fallback={<PageLoader />}><PostponePage /></Suspense>} />
              {organizerRoutes(orga)}
              <Route path="partager/tirage/:date" element={<RequireAdmin><Suspense fallback={<PageLoader />}><ShareDrawPage /></Suspense></RequireAdmin>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ChampionshipProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
