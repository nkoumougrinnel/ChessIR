/** Organisateur : créer, préparer et lancer la saison, puis ses réglages et la vérification des calculs (maquette Reglages). */
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { ErrorBox, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { admin } from '../../lib/api'
import { friendlyError } from '../../lib/supabase'
import type { Tournament } from '../../lib/types'
import { SHADOW_COUNT } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import { RegistrationSwitch } from './RegistrationSwitch'
import { SEASON } from '../participation/season'
import { seasonMonth } from '../standings/seasons'
import { hourLabel } from '../tonight/clock'
import { OutlineLink } from '../tonight/parts'
import { InfoLink, OrgaTitle } from './parts'
import { gameLabel } from './season'
import { standingsDiffs } from './verify'

/** start_tournament exige au moins deux joueurs au tirage. */
const MIN_PLAYERS = 2

function VerifyBlock() {
  const { participants, matches, byes, standings, nameOf, reload } = useChampionship()
  const [diffs, setDiffs] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)

  async function verify() {
    setBusy(true)
    await reload()
    setDiffs(
      standingsDiffs(
        participants.map((p) => ({ id: p.id, name: nameOf(p.id), suspended: p.status === 'suspended' })),
        matches,
        byes.map((b) => ({ participant_id: b.participant_id, points: b.points })),
        standings,
      ),
    )
    setBusy(false)
  }

  return (
    <section className="mt-7">
      <h2 className="font-display text-[22px] font-bold">Vérifier les calculs</h2>
      <p className="mt-2 text-[17px] leading-snug text-muted">Refait le classement à partir des matchs validés et signale chaque écart.</p>
      <OutlineLink onClick={() => void verify()}>{busy ? <Spinner /> : 'Vérifier maintenant'}</OutlineLink>
      {diffs && diffs.length === 0 && <p className="mt-3 text-[17px] font-semibold">Tout concorde.</p>}
      {diffs && diffs.length > 0 && (
        <ul className="mt-3 space-y-1 text-[16px] text-loss">
          {diffs.map((d) => <li key={d}>{d}</li>)}
        </ul>
      )}
    </section>
  )
}

/** Les lignes communes : les Ombres, les inscriptions, les numéros. */
function SetupRows() {
  const { organizerWhatsapp, whatsappUrl } = useChampionship()
  const { rows } = useShadows()
  return (
    <>
      <InfoLink label="Les Ombres" value={rows.length === 0 ? 'À publier' : `${rows.length} sur ${SHADOW_COUNT + 1} places`} to="/organiser/ombres" />
      <RegistrationSwitch />
      <InfoLink label="Ton numéro WhatsApp" value={organizerWhatsapp ? 'Ajouté' : 'À ajouter'} to="/organiser/saison/numero" />
      <InfoLink label="Groupe WhatsApp" value={whatsappUrl ? 'Lien ajouté' : 'À ajouter'} to="/organiser/saison/groupe" />
    </>
  )
}

/** Aucune saison en cours : on crée celle du mois. */
function NoSeason({ last }: { last: Tournament | null }) {
  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser" />
      <OrgaTitle>Saison</OrgaTitle>
      <p className="mt-3 text-[17px] leading-snug text-muted">{last ? `« ${last.name} » est terminée. ` : ''}Crée la saison du mois : elle reste en préparation jusqu’à ce que tu la lances.</p>
      <Link to="/organiser/saison/nouvelle" className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px]">Créer la saison</Link>
    </div>
  )
}

/** Saison en préparation : tout régler, puis la lancer (ou supprimer le brouillon). */
function DraftSeason({ t }: { t: Tournament }) {
  const { participants, reload } = useChampionship()
  const navigate = useNavigate()
  const [confirm, setConfirm] = useState<'start' | 'delete' | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const ready = participants.filter((p) => p.status === 'active').length >= MIN_PLAYERS

  async function act(kind: 'start' | 'delete') {
    if (confirm !== kind) return setConfirm(kind)
    setBusy(true)
    setError(null)
    try {
      if (kind === 'start') await admin.startTournament(t.id)
      else await admin.deleteTournament(t.id, t.name)
      await reload()
      if (kind === 'start') navigate('/organiser')
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
      setConfirm(null)
    }
  }

  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser" />
      <OrgaTitle>{t.name}</OrgaTitle>
      <p className="mt-2 mb-6 text-[17px] text-muted">En préparation</p>
      <div className="border-b border-line">
        <InfoLink label="Nom et points" value={`${t.bye_points} pt${t.bye_points > 1 ? 's' : ''} sans adversaire`} to="/organiser/saison/nouvelle" />
        <SetupRows />
      </div>
      <ErrorBox>{error}</ErrorBox>
      <button type="button" onClick={() => void act('start')} disabled={busy || !ready} className="btn-gold mt-6 h-[58px] w-full rounded-[14px] font-display text-[20px] disabled:opacity-50">
        {busy && confirm === 'start' ? <Spinner className="text-night-950" /> : confirm === 'start' ? 'Oui, lancer la saison' : 'Lancer la saison'}
      </button>
      <p className="mt-3 text-center text-[15px] text-muted">
        {!ready ? `Il faut au moins ${MIN_PLAYERS} inscrits au tirage.` : confirm === 'start' ? 'Les joueurs inscrits entrent dans la saison.' : 'Les inscriptions restent ouvertes après le lancement.'}
      </p>
      <button type="button" onClick={() => void act('delete')} disabled={busy} className="mx-auto mt-6 flex min-h-11 items-center text-[16px] font-semibold text-loss underline underline-offset-4">
        {confirm === 'delete' ? 'Oui, supprimer ce brouillon' : 'Supprimer ce brouillon'}
      </button>
    </div>
  )
}

export default function SeasonPage() {
  const { loading, tournament, matchHours } = useChampionship()
  if (loading) return <PageLoader />
  if (!tournament || tournament.status === 'finished') return <NoSeason last={tournament} />
  if (tournament.status === 'draft') return <DraftSeason t={tournament} />
  const bye = tournament.bye_points
  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser" />
      <OrgaTitle className="mb-6">Saison de {seasonMonth(tournament)}</OrgaTitle>
      <div className="border-b border-line">
        <InfoLink label="Dates" value={SEASON.dates} />
        <InfoLink label="Points" value="3, 1 et 0" />
        <InfoLink label="Sans adversaire" value={`${bye} point${bye > 1 ? 's' : ''}`} />
        <InfoLink label="Partie" value={gameLabel(tournament.chesscom_time_classes, tournament.chesscom_rated_only)} />
        <InfoLink label="Heure" value={`${hourLabel(matchHours.start)}, limite ${hourLabel(matchHours.deadline)}`} to="/organiser/saison/heure" />
        <SetupRows />
        <InfoLink label="Prix du podium" value="À annoncer" />
      </div>
      <VerifyBlock />
      {/* Le podium et les prix viennent d'abord : la page dit ce qui manque. */}
      <div className="mt-8 flex justify-center">
        <Link to="/organiser/terminer" className="min-h-11 text-[17px] font-semibold text-loss underline underline-offset-4">Terminer la saison</Link>
      </div>
    </div>
  )
}
