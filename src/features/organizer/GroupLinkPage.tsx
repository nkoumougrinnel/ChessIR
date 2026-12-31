/** Organisateur : le lien d'invitation du groupe WhatsApp, montré aux inscrits. */
import { useState } from 'react'
import { useChampionship } from '../../state/championship'
import { admin } from '../../lib/api'
import { PageLoader } from '../../components/ui'
import { Field } from '../auth/fields'
import { EditLayout } from '../me/EditField'
import { isGroupLink } from './season'

export default function GroupLinkPage() {
  const { loading } = useChampionship()
  // Le champ part du lien enregistré : on attend qu'il soit chargé.
  return loading ? <PageLoader /> : <GroupLinkForm />
}

function GroupLinkForm() {
  const { whatsappUrl, reload } = useChampionship()
  const [url, setUrl] = useState(whatsappUrl ?? '')
  const valid = isGroupLink(url)
  return (
    <EditLayout
      title="Groupe WhatsApp"
      back="/organiser/saison"
      hint="Le lien d’invitation du groupe (chat.whatsapp.com). Les inscrits le voient après leur inscription."
      disabled={!valid || url.trim() === whatsappUrl}
      onSave={async () => {
        await admin.setSetting('whatsapp_group_url', url.trim())
        await reload()
      }}
    >
      <Field
        label="Lien du groupe"
        type="url"
        autoCapitalize="none"
        placeholder="https://chat.whatsapp.com/..."
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        error={url.trim() && !valid ? 'Colle le lien d’invitation du groupe.' : undefined}
      />
    </EditLayout>
  )
}
