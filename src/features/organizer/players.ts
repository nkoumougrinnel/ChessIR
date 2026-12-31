/** Organisateur, les joueurs : titre affiché, recherche, comptes pas encore inscrits. Fonctions pures. */
import { KING_PLACE, placeLabel } from '../shadows/rules'

/** « 7e Ombre », « 1re Ombre », « Roi », ou « Éveillé » sans masque. */
export function shadowTitle(place: number | null | undefined): string {
  if (place == null) return 'Éveillé'
  return place === KING_PLACE ? 'Roi' : `${placeLabel(place)} Ombre`
}

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/** Le nom contient la recherche, sans tenir compte des accents ni des majuscules. */
export const matchesSearch = (name: string, query: string) => fold(name).includes(fold(query))

interface AccountLike {
  id: string
  display_name: string
  role: 'participant' | 'admin'
  is_active: boolean
}

/** Les comptes actifs de joueurs qui n'ont aucune participation à la saison, par nom. */
export function freeAccounts<T extends AccountLike>(profiles: T[], enrolledProfileIds: Set<string>): T[] {
  return profiles
    .filter((p) => p.role === 'participant' && p.is_active && !enrolledProfileIds.has(p.id))
    .sort((a, b) => a.display_name.localeCompare(b.display_name, 'fr'))
}
