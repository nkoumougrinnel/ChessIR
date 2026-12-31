/** Organisateur : changer le pseudo Chess.com d'un joueur, avec une raison qu'il verra (maquette ModifierJoueur). */
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { chesscom } from '../../lib/api'
import { PageLoader } from '../../components/ui'
import { Field } from '../auth/fields'
import { EditLayout } from '../me/EditField'
import { recordUsernameChange } from './api'
import type { Profile } from '../../lib/types'

const REASON_MAX = 280

export default function UsernamePage() {
  const { profileId = '' } = useParams()
  const { profiles } = useChampionship()
  const profile = profiles.get(profileId)
  // Le formulaire attend le profil : ses champs partent du pseudo actuel.
  return profile ? <UsernameForm profile={profile} /> : <PageLoader />
}

function UsernameForm({ profile }: { profile: Profile }) {
  const { reload } = useChampionship()
  const profileId = profile.id
  const [username, setUsername] = useState(profile.chesscom_username ?? '')
  const [reason, setReason] = useState('')
  const same = username.trim().toLowerCase() === (profile.chesscom_username ?? '').toLowerCase()
  return (
    <EditLayout
      title="Changer son pseudo"
      back={`/organiser/joueurs/${profileId}`}
      hint="Le joueur voit le changement et ta raison. C’est noté dans les décisions."
      disabled={same || !username.trim() || reason.trim().length < 3}
      onSave={async () => {
        // chesscom-sync vérifie le pseudo auprès de Chess.com et l'enregistre, puis on trace la décision.
        await chesscom({ action: 'set-username', profile_id: profileId, username: username.trim() })
        await recordUsernameChange(profileId, profile.chesscom_username, reason)
        await reload()
      }}
    >
      <Field
        label={`Pseudo Chess.com de ${profile.display_name}`}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        placeholder="On vérifie qu’il existe"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
      />
      <div className="mt-4">
        <Field label="Raison" placeholder="Son ancien compte est fermé" maxLength={REASON_MAX} value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
    </EditLayout>
  )
}
