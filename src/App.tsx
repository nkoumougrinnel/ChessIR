import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { lazy, Suspense, useEffect, type ReactNode } from 'react'
import { AuthProvider, useAuth } from './state/auth'
import { ChampionshipProvider, useChampionship } from './state/championship'
import { hideSplash } from './lib/splash'
import { UpdateBanner } from './components/UpdateBanner'
import { ShareProvider } from './components/ShareSheet'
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
import ProfilePage from './pages/ProfilePage'
import EditProfilePage from './pages/EditProfilePage'
import AwardsPage from './pages/AwardsPage'
import NotificationsPage from './features/notifications/NotificationsPage'
import PlayerHistoryPage from './pages/PlayerHistoryPage'
import ArenaPage from './pages/ArenaPage'
import ResetPasswordPage, { RESET_PATH, mustChangePassword } from './pages/ResetPasswordPage'
import RulesPage from './features/participation/RulesPage'
import ShadowsPage from './features/shadows/ShadowsPage'
import ShadowPage from './features/shadows/ShadowPage'

// Espace admin chargé à la demande : les participants ne téléchargent pas ce code.
const AdminLayout = lazy(() => import('./admin/AdminLayout'))
const OrganizerPage = lazy(() => import('./features/organizer/OrganizerPage'))
const SendTicketsPage = lazy(() => import('./features/tickets/SendTicketsPage'))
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
const OrganizerAwardsPage = lazy(() => import('./features/organizer/AwardsPage'))
const ShopPage = lazy(() => import('./features/shop/ShopPage'))
const ItemPage = lazy(() => import('./features/shop/ItemPage'))
const PostponePage = lazy(() => import('./features/shop/PostponePage'))
const PhrasesPage = lazy(() => import('./features/organizer/PhrasesPage'))
const OrganizerMatchesPage = lazy(() => import('./features/organizer/MatchesPage'))
const ArbitragePage = lazy(() => import('./features/organizer/ArbitragePage'))
const DrawPage = lazy(() => import('./features/organizer/DrawPage'))
const AdminDashboard = lazy(() => import('./admin/AdminDashboard'))
const AdminPlayers = lazy(() => import('./admin/AdminPlayers'))
const AdminWeeks = lazy(() => import('./admin/AdminWeeks'))
const AdminMatches = lazy(() => import('./admin/AdminMatches'))
const AdminMatchDetail = lazy(() => import('./admin/AdminMatchDetail'))
const AdminStandings = lazy(() => import('./admin/AdminStandings'))
const AdminAwards = lazy(() => import('./admin/AdminAwards'))
const AdminTeams = lazy(() => import('./admin/AdminTeams'))
const AdminChristmas = lazy(() => import('./admin/AdminChristmas'))
const AdminShadows = lazy(() => import('./features/shadows/AdminShadows'))
const AdminFees = lazy(() => import('./features/fee/AdminFees'))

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

export default function App() {
  if (!isConfigured) {
    hideSplash()
    return <MissingConfig />
  }
  return (
    <BrowserRouter>
      <AuthProvider>
        <ChampionshipProvider>
          <ShareProvider>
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
              <Route path="arene" element={<ArenaPage />} />
              <Route path="classement" element={<StandingsPage />} />
              <Route path="classement/saison/:id" element={<PastStandingsPage />} />
              <Route path="profil" element={<MePage />} />
              <Route path="profil/reglages" element={<SettingsPage />} />
              <Route path="cotisation" element={<FeePage />} />
              <Route path="profil/modifier" element={<EditProfilePage />} />
              <Route path="profil/nom" element={<EditNamePage />} />
              <Route path="profil/chesscom" element={<EditChesscomPage />} />
              <Route path="profil/whatsapp" element={<EditWhatsAppPage />} />
              <Route path="profil/recompenses" element={<Suspense fallback={<PageLoader />}><DistinctionsPage /></Suspense>} />
              <Route path="joueurs/:participantId" element={<ProfilePage />} />
              <Route path="joueurs/:participantId/historique" element={<PlayerHistoryPage />} />
              <Route path="recompenses" element={<AwardsPage />} />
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
              <Route path="partager/classement" element={<Suspense fallback={<PageLoader />}><ShareStandingsPage /></Suspense>} />
              <Route path="boutique" element={<Suspense fallback={<PageLoader />}><ShopPage /></Suspense>} />
              <Route path="boutique/:item" element={<Suspense fallback={<PageLoader />}><ItemPage /></Suspense>} />
              <Route path="reporter/:matchId" element={<Suspense fallback={<PageLoader />}><PostponePage /></Suspense>} />
              <Route path="organiser" element={<RequireAdmin><Suspense fallback={<PageLoader />}><OrganizerPage /></Suspense></RequireAdmin>} />
              <Route path="organiser/tickets" element={<RequireAdmin><Suspense fallback={<PageLoader />}><SendTicketsPage /></Suspense></RequireAdmin>} />
              <Route path="organiser/matchs" element={<RequireAdmin><Suspense fallback={<PageLoader />}><OrganizerMatchesPage /></Suspense></RequireAdmin>} />
              <Route path="organiser/matchs/:id" element={<RequireAdmin><Suspense fallback={<PageLoader />}><ArbitragePage /></Suspense></RequireAdmin>} />
              <Route path="organiser/tirage" element={<RequireAdmin><Suspense fallback={<PageLoader />}><DrawPage /></Suspense></RequireAdmin>} />
              <Route path="organiser/phrases" element={<RequireAdmin><Suspense fallback={<PageLoader />}><PhrasesPage /></Suspense></RequireAdmin>} />
              <Route path="partager/tirage/:date" element={<RequireAdmin><Suspense fallback={<PageLoader />}><ShareDrawPage /></Suspense></RequireAdmin>} />
              <Route path="organiser/recompenses" element={<RequireAdmin><Suspense fallback={<PageLoader />}><OrganizerAwardsPage /></Suspense></RequireAdmin>} />
            </Route>
            <Route
              path="/admin"
              element={
                <RequireAuth>
                  <RequireAdmin>
                    <Suspense fallback={<PageLoader />}>
                      <AdminLayout />
                    </Suspense>
                  </RequireAdmin>
                </RequireAuth>
              }
            >
              <Route index element={<AdminDashboard />} />
              <Route path="joueurs" element={<AdminPlayers />} />
              <Route path="semaines" element={<AdminWeeks />} />
              <Route path="equipes" element={<AdminTeams />} />
              <Route path="noel" element={<AdminChristmas />} />
              <Route path="ombres" element={<AdminShadows />} />
              <Route path="cotisations" element={<AdminFees />} />
              <Route path="matchs" element={<AdminMatches />} />
              <Route path="matchs/:id" element={<AdminMatchDetail />} />
              <Route path="classements" element={<AdminStandings />} />
              <Route path="recompenses" element={<AdminAwards />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </ShareProvider>
        </ChampionshipProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
