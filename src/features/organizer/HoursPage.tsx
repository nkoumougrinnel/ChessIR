/** Organisateur : l'heure des matchs et la dernière limite (maquette ModifierSaison). */
import { useState } from 'react'
import { useChampionship } from '../../state/championship'
import { PageLoader } from '../../components/ui'
import { Field } from '../auth/fields'
import { EditLayout } from '../me/EditField'
import { parseHour, toHHMM, validHours } from '../tonight/clock'
import { setMatchHours } from './api'

export default function HoursPage() {
  const { loading } = useChampionship()
  return loading ? <PageLoader /> : <HoursForm />
}

function HoursForm() {
  const { matchHours, reload } = useChampionship()
  const [start, setStart] = useState(toHHMM(matchHours.start))
  const [deadline, setDeadline] = useState(toHHMM(matchHours.deadline))
  const valid = validHours(parseHour(start), parseHour(deadline))
  const same = start === toHHMM(matchHours.start) && deadline === toHHMM(matchHours.deadline)
  return (
    <EditLayout
      title="Heure des matchs"
      back="/organiser/saison"
      hint="Le changement vaut dès le prochain tirage. Tous les joueurs sont prévenus."
      disabled={!valid || same}
      onSave={async () => {
        await setMatchHours(start, deadline)
        await reload()
      }}
    >
      <Field label="Rendez-vous" type="time" value={start} onChange={(e) => setStart(e.target.value)} />
      <Field
        label="Dernière limite"
        type="time"
        value={deadline}
        onChange={(e) => setDeadline(e.target.value)}
        error={!valid && parseHour(start) != null && parseHour(deadline) != null ? 'La limite vient après le rendez-vous, au plus 3 heures après.' : undefined}
      />
    </EditLayout>
  )
}
