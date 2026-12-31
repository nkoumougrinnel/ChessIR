/** Organisateur : les inscrits de la saison, leur titre d'Ombre, et les comptes pas encore inscrits. */
import { useChampionship } from '../../state/championship'
import { useShadows } from '../shadows/useShadows'
import { freeAccounts } from './players'

export function usePlayers() {
  const { participants, profiles } = useChampionship()
  const { rows } = useShadows()
  const placeOf = (profileId: string) => rows.find((r) => r.profile_id === profileId)?.place ?? null
  const byName = (a: { profile_id: string }, b: { profile_id: string }) =>
    (profiles.get(a.profile_id)?.display_name ?? '').localeCompare(profiles.get(b.profile_id)?.display_name ?? '', 'fr')
  const enrolled = participants.filter((p) => p.status !== 'suspended').sort(byName)
  const suspended = participants.filter((p) => p.status === 'suspended').sort(byName)
  const free = freeAccounts([...profiles.values()], new Set(participants.map((p) => p.profile_id)))
  return { enrolled, suspended, free, placeOf }
}
