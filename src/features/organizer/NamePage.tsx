/** Organisateur : corriger le nom affiché d'un joueur (classement, tirage, partages). */
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useChampionship } from '../../state/championship'
import { admin } from '../../lib/api'
import type { Profile } from '../../lib/types'
import { PageLoader } from '../../components/ui'
import { Field } from '../auth/fields'
import { EditLayout } from '../me/EditField'

const NAME_MIN = 2
const NAME_MAX = 40

export default function NamePage() {
  const { profileId = '' } = useParams()
  const profile = useChampionship().profiles.get(profileId)
  return profile ? <NameForm profile={profile} /> : <PageLoader />
}

function NameForm({ profile }: { profile: Profile }) {
  const { reload } = useChampionship()
  const [name, setName] = useState(profile.display_name)
  const clean = name.trim()
  return (
    <EditLayout
      title="Changer son nom"
      back={`/organiser/joueurs/${profile.id}`}
      hint="C’est le nom que tout le monde voit dans le classement et le tirage."
      disabled={clean.length < NAME_MIN || clean === profile.display_name}
      onSave={async () => {
        // Seul le nom change : la note déclarée et le compte restent tels quels.
        await admin.updateProfile({ id: profile.id, display_name: clean, declared_elo: profile.declared_elo, is_active: profile.is_active, initial_elo: null })
        await reload()
      }}
    >
      <Field label={`Nom de ${profile.display_name}`} maxLength={NAME_MAX} value={name} onChange={(e) => setName(e.target.value)} />
    </EditLayout>
  )
}
