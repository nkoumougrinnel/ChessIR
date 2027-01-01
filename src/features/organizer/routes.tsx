/** Les routes de l'onglet Organiser : réservées à l'administrateur, chargées à la demande. */
import { lazy, type ReactNode } from 'react'
import { Route } from 'react-router-dom'

// L'espace organisateur est chargé à la demande : les joueurs ne téléchargent pas ce code.
const OrganizerPage = lazy(() => import('./OrganizerPage'))
const SendTicketsPage = lazy(() => import('../tickets/SendTicketsPage'))
const OrganizerAwardsPage = lazy(() => import('./AwardsPage'))
const PhrasesPage = lazy(() => import('./PhrasesPage'))
const OrganizerMatchesPage = lazy(() => import('./MatchesPage'))
const ArbitragePage = lazy(() => import('./ArbitragePage'))
const DrawPage = lazy(() => import('./DrawPage'))
const OrgaPlayersPage = lazy(() => import('./PlayersPage'))
const FreeAccountsPage = lazy(() => import('./FreeAccountsPage'))
const PlayerCardPage = lazy(() => import('./PlayerCardPage'))
const TempPasswordPage = lazy(() => import('./TempPasswordPage'))
const SeasonPage = lazy(() => import('./SeasonPage'))
const GroupLinkPage = lazy(() => import('./GroupLinkPage'))
const DecisionsPage = lazy(() => import('./DecisionsPage'))
const FeaturesPage = lazy(() => import('./FeaturesPage'))
const SuspendPage = lazy(() => import('./SuspendPage'))
const UsernamePage = lazy(() => import('./UsernamePage'))
const SeasonFormPage = lazy(() => import('./SeasonFormPage'))
const OrganizerPhonePage = lazy(() => import('./OrganizerPhonePage'))
const ShadowsPage = lazy(() => import('./ShadowsPage'))
const HoursPage = lazy(() => import('./HoursPage'))
const OrgaPrizesPage = lazy(() => import('../podium/OrgaPrizes'))
const OrgaPrizeRefPage = lazy(() => import('../podium/OrgaPrizes').then((m) => ({ default: m.OrgaPrizeRefPage })))
const EndSeasonPage = lazy(() => import('../podium/EndSeasonPage'))
const OrgaKingPage = lazy(() => import('../king/OrgaKing'))
const OrgaVotePage = lazy(() => import('../election/ElectionPages').then((m) => ({ default: m.OrgaVotePage })))
const NamePage = lazy(() => import('./NamePage'))
const TeamsFormPage = lazy(() => import('./TeamsFormPage'))
const MeetingsPage = lazy(() => import('./MeetingsPage'))
const AdminFees = lazy(() => import('../fee/AdminFees'))

/** `guard` : réserve l'écran à l'administrateur et l'enveloppe d'un chargement. */
export function organizerRoutes(guard: (page: ReactNode) => ReactNode) {
  return [
    <Route key="organiser" path="organiser" element={guard(<OrganizerPage />)} />,
    <Route key="organiser/tickets" path="organiser/tickets" element={guard(<SendTicketsPage />)} />,
    <Route key="organiser/matchs" path="organiser/matchs" element={guard(<OrganizerMatchesPage />)} />,
    <Route key="organiser/matchs/:id" path="organiser/matchs/:id" element={guard(<ArbitragePage />)} />,
    <Route key="organiser/tirage" path="organiser/tirage" element={guard(<DrawPage />)} />,
    <Route key="organiser/phrases" path="organiser/phrases" element={guard(<PhrasesPage />)} />,
    <Route key="organiser/recompenses" path="organiser/recompenses" element={guard(<OrganizerAwardsPage />)} />,
    <Route key="organiser/joueurs" path="organiser/joueurs" element={guard(<OrgaPlayersPage />)} />,
    <Route key="organiser/joueurs/libres" path="organiser/joueurs/libres" element={guard(<FreeAccountsPage />)} />,
    <Route key="organiser/joueurs/:profileId" path="organiser/joueurs/:profileId" element={guard(<PlayerCardPage />)} />,
    <Route key="organiser/joueurs/:profileId/mot-de-passe" path="organiser/joueurs/:profileId/mot-de-passe" element={guard(<TempPasswordPage />)} />,
    <Route key="organiser/joueurs/:profileId/suspendre" path="organiser/joueurs/:profileId/suspendre" element={guard(<SuspendPage />)} />,
    <Route key="organiser/joueurs/:profileId/pseudo" path="organiser/joueurs/:profileId/pseudo" element={guard(<UsernamePage />)} />,
    <Route key="organiser/joueurs/:profileId/nom" path="organiser/joueurs/:profileId/nom" element={guard(<NamePage />)} />,
    <Route key="organiser/equipes" path="organiser/equipes" element={guard(<TeamsFormPage />)} />,
    <Route key="organiser/rencontres" path="organiser/rencontres" element={guard(<MeetingsPage />)} />,
    <Route key="organiser/vote" path="organiser/vote" element={guard(<OrgaVotePage />)} />,
    <Route key="organiser/roi" path="organiser/roi" element={guard(<OrgaKingPage />)} />,
    <Route key="organiser/prix" path="organiser/prix" element={guard(<OrgaPrizesPage />)} />,
    <Route key="organiser/prix/:id" path="organiser/prix/:id" element={guard(<OrgaPrizeRefPage />)} />,
    <Route key="organiser/terminer" path="organiser/terminer" element={guard(<EndSeasonPage />)} />,
    <Route key="organiser/cotisations" path="organiser/cotisations" element={guard(<AdminFees />)} />,
    <Route key="organiser/saison" path="organiser/saison" element={guard(<SeasonPage />)} />,
    <Route key="organiser/saison/heure" path="organiser/saison/heure" element={guard(<HoursPage />)} />,
    <Route key="organiser/saison/groupe" path="organiser/saison/groupe" element={guard(<GroupLinkPage />)} />,
    <Route key="organiser/saison/nouvelle" path="organiser/saison/nouvelle" element={guard(<SeasonFormPage />)} />,
    <Route key="organiser/saison/numero" path="organiser/saison/numero" element={guard(<OrganizerPhonePage />)} />,
    <Route key="organiser/ombres" path="organiser/ombres" element={guard(<ShadowsPage />)} />,
    <Route key="organiser/decisions" path="organiser/decisions" element={guard(<DecisionsPage />)} />,
    <Route key="organiser/fonctions" path="organiser/fonctions" element={guard(<FeaturesPage />)} />,
  ]
}
