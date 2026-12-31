/** Les décors du mois de tous les joueurs (cadre, phrase, entrée de victoire, affiche), chargés une fois. */
import { useEffect, useState } from 'react'
import { fetchCosmetics, type Cosmetic } from './api'

let cache: Promise<Cosmetic[]> | null = null
const load = () => (cache ??= fetchCosmetics().catch(() => ((cache = null), [])))

/** À appeler après un achat, pour que les écrans voient le nouveau décor. */
export const forgetCosmetics = () => {
  cache = null
}

export function useCosmetics() {
  const [list, setList] = useState<Cosmetic[] | null>(null)
  useEffect(() => {
    let alive = true
    void load().then((l) => alive && setList(l))
    return () => {
      alive = false
    }
  }, [])
  const of = (profileId: string | undefined, item: Cosmetic['item']) =>
    profileId && list ? list.find((c) => c.profile_id === profileId && c.item === item) : undefined
  return {
    ready: list !== null,
    hasFrame: (profileId?: string) => of(profileId, 'frame') != null,
    hasVictory: (profileId?: string) => of(profileId, 'victory') != null,
    phraseOf: (profileId?: string) => of(profileId, 'phrase')?.variant ?? null,
    posterOf: (profileId?: string) => of(profileId, 'poster')?.variant ?? null,
  }
}
