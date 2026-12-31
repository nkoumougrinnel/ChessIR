/** Saison : ouvrir ou fermer les inscriptions (les joueurs participent d'eux-mêmes quand elles sont ouvertes). */
import { useState } from 'react'
import { useChampionship } from '../../state/championship'
import { friendlyError } from '../../lib/supabase'
import { ErrorBox } from '../../components/ui'
import { setRegistrationOpen } from '../participation/api'
import { SwitchRow } from './parts'

export function RegistrationSwitch() {
  const { tournament, participants, reload } = useChampionship()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  if (!tournament || tournament.status === 'finished') return null
  const open = tournament.registration_open
  const count = participants.filter((p) => p.status !== 'suspended').length

  async function toggle() {
    setBusy(true)
    setError(null)
    try {
      await setRegistrationOpen(tournament!.id, !open)
      await reload()
    } catch (e) {
      setError(friendlyError((e as Error).message))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <SwitchRow
        label="Inscriptions"
        sub={`${open ? 'Ouvertes' : 'Fermées'}, ${count} inscrit${count > 1 ? 's' : ''}`}
        on={open}
        busy={busy}
        onToggle={() => void toggle()}
      />
      <ErrorBox>{error}</ErrorBox>
    </>
  )
}
