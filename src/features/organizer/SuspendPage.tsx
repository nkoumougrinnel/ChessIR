/** Organisateur : suspendre un joueur, en connaissant ce que ça change (maquette ConfirmerSuspension). */
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox, PageHeader, PageLoader, Spinner } from '../../components/ui'
import { InfoRows } from '../participation/ui'
import { maskFor, maskNoun } from '../shadows/rules'
import { OutlineLink } from '../tonight/parts'
import { suspendParticipant } from './api'
import { OrgaTitle } from './parts'
import { usePlayers } from './usePlayers'

const REASON_MAX = 280

export default function SuspendPage() {
  const { profileId = '' } = useParams()
  const navigate = useNavigate()
  const { profiles, participants, reload } = useChampionship()
  const { placeOf } = usePlayers()
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const profile = profiles.get(profileId)
  const participant = participants.find((p) => p.profile_id === profileId)
  if (!profile || !participant) return <PageLoader />
  const place = placeOf(profileId)
  const back = `/organiser/joueurs/${profileId}`

  async function suspend() {
    setBusy(true)
    setError(null)
    try {
      await suspendParticipant(participant!.id, reason)
      await reload()
      navigate(back, { replace: true })
    } catch (e) {
      setError(friendlyError((e as Error).message))
      setBusy(false)
    }
  }

  return (
    <div className="pb-6">
      <PageHeader title="" back={back} />
      <OrgaTitle>Suspendre {profile.display_name} ?</OrgaTitle>
      <InfoRows
        rows={[
          ['Tirage', 'Il n’y est plus'],
          ['Masque', place != null && place > 0 ? `Il perd ${maskNoun(maskFor(place).name)}` : 'Pas de masque'],
          ['Résultats', 'Gardés'],
        ]}
      />
      <label htmlFor="suspend-reason" className="label mt-6 block">Raison, il la verra</label>
      <input
        id="suspend-reason"
        className="input"
        placeholder="3 matchs non joués"
        maxLength={REASON_MAX}
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <ErrorBox>{error}</ErrorBox>
      <button
        type="button"
        onClick={() => void suspend()}
        disabled={busy || reason.trim().length < 3}
        className="mt-4 grid h-[58px] w-full place-items-center rounded-[14px] bg-loss font-display text-[20px] font-bold text-night-950 disabled:opacity-50"
      >
        {busy ? <Spinner className="text-night-950" /> : 'Suspendre'}
      </button>
      <OutlineLink to={back}>Annuler</OutlineLink>
      <p className="mt-4 text-[16px] text-muted">Tu peux le réintégrer quand tu veux.</p>
    </div>
  )
}
