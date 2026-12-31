/** Ce qu'une affiche montre d'un joueur : nom, masque, décor d'affiche du mois. */
import { useChampionship } from '../../state/championship'
import { maskFor } from '../shadows/rules'
import { useShadows } from '../shadows/useShadows'
import type { PosterVariant } from '../shop/items'
import { useCosmetics } from '../shop/useCosmetics'
import type { PosterPlayer } from './posters'

export function usePosterPlayer() {
  const { profileOf, nameOf } = useChampionship()
  const { rows, loading } = useShadows()
  const { posterOf, ready } = useCosmetics()
  const ofProfile = (profileId: string, name: string): PosterPlayer => {
    const place = rows.find((r) => r.profile_id === profileId)?.place ?? null
    return { name, place, mask: place != null ? maskFor(place).name : 'Éveillé', decor: posterOf(profileId) as PosterVariant | null }
  }
  return {
    /** Vrai tant que les masques ou les décors chargent : l'image attend. */
    loading: loading || !ready,
    /** Change quand les masques arrivent : les écrans refont leur image. */
    key: rows.map((r) => `${r.place}:${r.profile_id}`).join(','),
    ofParticipant: (participantId: string) => ofProfile(profileOf(participantId)?.id ?? '', nameOf(participantId)),
    ofProfile,
  }
}
