/** Organisateur : la fiche d'un joueur, et ce qu'on peut faire pour l'aider (maquette JoueurOrga). */
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { chesscom } from '../../lib/api'
import { ErrorBox, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { fetchContacts } from '../participation/api'
import { whatsappLink } from '../participation/phone'
import { ShadowMask } from '../shadows/ShadowMask'
import { OutlineLink } from '../tonight/parts'
import { shadowTitle } from './players'
import { InfoLink, OrgaTitle } from './parts'
import { usePlayers } from './usePlayers'
import { reinstateParticipant } from './api'
import { KING_PLACE } from '../shadows/rules'
import { SuperAdminActions } from './SuperAdminActions'

const MASK = 96
const CC_STATUS = { verified: 'Vérifié', not_found: 'Introuvable', error: 'À revérifier' } as const

export default function PlayerCardPage() {
  const { profileId = '' } = useParams()
  const { profiles, participants, chesscomProfiles, matches, reload } = useChampionship()
  const { placeOf } = usePlayers()
  const [phone, setPhone] = useState<string | null | undefined>(undefined)
  const [syncing, setSyncing] = useState(false)
  const [synced, setSynced] = useState(false)
  const [reinstating, setReinstating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    fetchContacts([profileId]).then((m) => setPhone(m.get(profileId) ?? null), () => setPhone(null))
  }, [profileId])

  const profile = profiles.get(profileId)
  if (!profile) return <PageLoader />
  const participant = participants.find((p) => p.profile_id === profileId)
  const place = placeOf(profileId)
  const cc = chesscomProfiles.get(profileId)
  const played = participant ? matches.filter((m) => (m.white_id === participant.id || m.black_id === participant.id) && m.status === 'validated').length : 0
  const status = !participant ? 'pas inscrit' : participant.status === 'suspended' ? 'suspendu' : 'inscrit'

  async function reinstate() {
    setReinstating(true)
    setError(null)
    try {
      await reinstateParticipant(participant!.id)
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setReinstating(false)
    }
  }

  async function resync() {
    setSyncing(true)
    setError(null)
    try {
      await chesscom({ action: 'sync-profile', profile_id: profileId, force: true })
      await reload()
      setSynced(true)
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="pb-6">
      <PageHeader title="" back="/organiser/joueurs" />
      <div className="flex items-end gap-3">
        <div className="min-w-0 flex-1">
          <OrgaTitle>{profile.display_name}</OrgaTitle>
          <p className="mt-2 text-[17px] text-muted">{profile.role === 'admin' ? 'Admin' : `${shadowTitle(place)}, ${status}`}</p>
        </div>
        {place != null && <ShadowMask place={place} size={MASK} />}
      </div>
      <div className="mt-6 border-b border-line">
        <InfoLink label="Nom" value={profile.display_name} to={`/organiser/joueurs/${profileId}/nom`} />
        <InfoLink label="Pseudo Chess.com" value={!profile.chesscom_username ? 'Absent' : cc ? CC_STATUS[cc.status] : 'Pas vérifié'} to={`/organiser/joueurs/${profileId}/pseudo`} />
        <InfoLink label="Note Chess IR" value={participant?.rating ?? '—'} />
        <InfoLink label="WhatsApp" value={phone === undefined ? '' : phone ? 'Ajouté' : 'Absent'} href={phone ? whatsappLink(phone) : undefined} />
        {participant && <InfoLink label="Cotisation" value="Voir" to="/organiser/cotisations" />}
        {participant && <InfoLink label="Ses matchs" value={`${played} joué${played > 1 ? 's' : ''}`} to={`/joueurs/${participant.id}`} />}
      </div>
      <div className="mt-5">
        <ErrorBox>{error}</ErrorBox>
        {profile.chesscom_username && (
          <OutlineLink onClick={() => void resync()}>
            {syncing ? <Spinner /> : synced ? 'Resynchronisé' : 'Resynchroniser avec Chess.com'}
          </OutlineLink>
        )}
        <OutlineLink to={`/organiser/joueurs/${profileId}/mot-de-passe`}>Donner un mot de passe provisoire</OutlineLink>
        {participant && participant.status !== 'suspended' && (
          <>
            <OutlineLink to={`/organiser/joueurs/${profileId}/suspendre`}>Suspendre sa participation</OutlineLink>
            <p className="mt-3 text-[16px] leading-snug text-muted">Suspendu, il n’est plus tiré au sort et perd son titre d’Ombre. Ses résultats restent.</p>
          </>
        )}
        {participant?.status === 'suspended' && place !== KING_PLACE && (
          <>
            <OutlineLink onClick={() => void reinstate()}>{reinstating ? <Spinner /> : 'Réintégrer'}</OutlineLink>
            <p className="mt-3 text-[16px] leading-snug text-muted">Il revient au prochain tirage, sans son ancien masque.</p>
          </>
        )}
      </div>
      <SuperAdminActions target={profile} />
    </div>
  )
}
