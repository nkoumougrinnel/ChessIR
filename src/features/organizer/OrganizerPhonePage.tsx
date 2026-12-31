/** Organisateur : son numéro WhatsApp, pour qu'un joueur le prévienne quand il ne peut pas jouer. */
import { useState } from 'react'
import { useChampionship } from '../../state/championship'
import { admin } from '../../lib/api'
import { PageLoader } from '../../components/ui'
import { Field } from '../auth/fields'
import { EditLayout } from '../me/EditField'
import { formatPhone, normalizePhone } from '../participation/phone'

export default function OrganizerPhonePage() {
  const { loading } = useChampionship()
  return loading ? <PageLoader /> : <PhoneForm />
}

function PhoneForm() {
  const { organizerWhatsapp, reload } = useChampionship()
  const saved = organizerWhatsapp ? formatPhone(organizerWhatsapp) : ''
  const [value, setValue] = useState(saved)
  const invalid = value.trim() !== '' && !normalizePhone(value)
  return (
    <EditLayout
      title="Ton numéro WhatsApp"
      back="/organiser/saison"
      hint="Un joueur qui ne peut pas jouer le soir te prévient par WhatsApp. Sans numéro, le lien « Je ne peux pas jouer ce soir » n’apparaît pas."
      disabled={invalid || value.trim() === saved}
      onSave={async () => {
        await admin.setSetting('organizer_whatsapp', value.trim())
        await reload()
      }}
    >
      <Field label="Numéro" type="tel" inputMode="tel" placeholder="6XX XX XX XX" value={value} onChange={(e) => setValue(e.target.value)} error={invalid ? 'Numéro camerounais attendu.' : undefined} />
    </EditLayout>
  )
}
