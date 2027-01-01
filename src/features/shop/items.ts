/** Les articles de la boutique (prix : shop_price, migration 34). Rien ici n'aide à gagner un match. */
import { TIMEZONE } from '../tonight/clock'

export type ItemKey = 'poster' | 'phrase' | 'frame' | 'victory' | 'joker'
export type PosterVariant = 'orage' | 'soleil' | 'etoiles'

export interface Item {
  key: ItemKey
  title: string
  price: number
  /** Sur la carte de la boutique (seulement pour le décor d'affiche, la grande carte). */
  short?: string
  /** Sur la page de l'article. */
  description: string
}

export const ITEMS: Record<ItemKey, Item> = {
  poster: {
    key: 'poster',
    title: 'Décor d’affiche',
    price: 10,
    short: 'Ta moitié, sur toutes tes affiches du mois',
    description: 'Il habille ta moitié tout le mois, même quand c’est ton adversaire qui partage l’affiche.',
  },
  phrase: { key: 'phrase', title: 'Phrase de défi', price: 6, description: 'Ton adversaire la lit chaque fois que tu le défies, pendant tout le mois.' },
  frame: { key: 'frame', title: 'Cadre de photo', price: 8, description: 'Il entoure ta photo au classement, sur ton profil et sur ta fiche d’Ombre, pendant tout le mois.' },
  victory: { key: 'victory', title: 'Entrée de victoire', price: 12, description: 'Quand tu gagnes, ton adversaire voit cette animation avant son résultat.' },
  joker: { key: 'joker', title: 'Joker de report', price: 15, description: 'Ton match passe au lendemain, à la même heure. Un par mois, à utiliser avant 18 h.' },
}

export const SMALL_ITEMS: ItemKey[] = ['phrase', 'frame', 'victory', 'joker']

export const POSTER_VARIANTS: Array<{ value: PosterVariant; label: string }> = [
  { value: 'orage', label: 'Orage' },
  { value: 'soleil', label: 'Soleil' },
  { value: 'etoiles', label: 'Étoiles' },
]

export const PHRASE_MAX = 40
export const isItemKey = (s: string | undefined): s is ItemKey => s != null && s in ITEMS

/** Le premier jour du mois en cours à Yaoundé, « 2027-01-01 » (shop_month). */
export function currentMonth(now: Date = new Date()): string {
  const day = new Intl.DateTimeFormat('fr-CA', { timeZone: TIMEZONE }).format(now)
  return `${day.slice(0, 7)}-01`
}

/** Le bouton d'achat : prendre, ou ce qui manque. */
export function buyState(price: number, balance: number, owned: boolean): { kind: 'owned' } | { kind: 'buy'; left: number } | { kind: 'short'; missing: number } {
  if (owned) return { kind: 'owned' }
  return balance >= price ? { kind: 'buy', left: balance - price } : { kind: 'short', missing: price - balance }
}
