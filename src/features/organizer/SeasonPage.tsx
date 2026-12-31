/** Organisateur : les réglages de la saison, et la vérification des calculs (maquette Reglages). */
import { useState } from 'react'
import { useChampionship } from '../../state/championship'
import { PageHeader, PageLoader, Spinner } from '../../components/ui'
import { SEASON } from '../participation/season'
import { seasonMonth } from '../standings/seasons'
import { GAME_DEADLINE, GAME_START } from '../tonight/clock'
import { OutlineLink } from '../tonight/parts'
import { InfoLink, OrgaTitle } from './parts'
import { gameLabel, hourLabel } from './season'
import { standingsDiffs } from './verify'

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

export default function SeasonPage() {
  const { tournament, whatsappUrl } = useChampionship()
  if (!tournament) return <PageLoader />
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
        <InfoLink label="Heure" value={`${hourLabel(GAME_START)}, limite ${hourLabel(GAME_DEADLINE)}`} />
        <InfoLink label="Groupe WhatsApp" value={whatsappUrl ? 'Lien ajouté' : 'À ajouter'} to="/organiser/saison/groupe" />
        <InfoLink label="Prix du podium" value="À annoncer" />
      </div>
      <VerifyBlock />
    </div>
  )
}
