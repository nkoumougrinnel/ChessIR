/** Le podium et les prix (lot 5) : règles pures, sans accès au serveur. */
import { ordinal } from '../standings/rules'

/** Les 5 distinctions du podium, dans l'ordre de la maquette. */
export const PODIUM_CODES = ['wall', 'series', 'slayer', 'ascent', 'regular'] as const
export type PodiumCode = (typeof PODIUM_CODES)[number]
export const PODIUM_SIZE = 3
export const CONFIRM_WORD = 'TERMINER'

export interface Prize {
  id: string
  participant_id: string
  kind: 'place' | 'king'
  place: number | null
  shares: number
  sent_at: string | null
  reference: string | null
  received_at: string | null
}

/** Ce que l'organisateur voit en plus : le nom et le numéro. */
export interface OrgaPrize extends Prize {
  display_name: string
  operator: 'mtn' | 'orange' | null
  number: string | null
  account_name: string | null
}

/** « 2e place », ou « Prime du Roi ». */
export const prizeName = (p: Pick<Prize, 'kind' | 'place'>) => (p.kind === 'place' ? `${placeWord(p.place!)} place` : 'Prime du Roi')
const placeWord = (n: number) => (n === 1 ? '1re' : ordinal(n))

/** Le détail d'un prix pour son joueur (MesPrix) : la place est annoncée au début du mois, la Prime se partage. */
export const prizeDetail = (p: Prize) =>
  p.kind === 'place' ? 'Annoncée au début du mois' : p.shares > 1 ? `Ta part, 1 sur ${p.shares}` : 'Toute la Prime'

/** « 2e place, Prime du Roi ». */
export const prizesLine = (prizes: Prize[]) => sortPrizes(prizes).map(prizeName).join(', ')

/** Les places d'abord, puis la Prime. */
export const sortPrizes = <T extends Prize>(prizes: T[]) =>
  [...prizes].sort((a, b) => (a.kind === b.kind ? (a.place ?? 0) - (b.place ?? 0) : a.kind === 'place' ? -1 : 1))

/** Pour l'organisateur : « Pour 1re place », « Prime du Roi, 1 sur 3 ». */
export const prizeFor = (p: Prize) => (p.kind === 'king' && p.shares > 1 ? `Prime du Roi, 1 sur ${p.shares}` : prizeName(p))

export type PrizeStatus = 'missing' | 'ready' | 'sent' | 'received'
export const prizeStatus = (p: OrgaPrize): PrizeStatus =>
  p.received_at ? 'received' : p.sent_at ? 'sent' : p.number ? 'ready' : 'missing'

export const allSent = (prizes: Prize[]) => prizes.length > 0 && prizes.every((p) => p.sent_at)

/** Ce que le joueur primé voit sur /prix : le formulaire, ou ce qui est envoyé. */
export type PrizeStep = 'form' | 'waiting' | 'sent' | 'done'
export function prizeStep(prizes: Prize[], hasAccount: boolean): PrizeStep {
  if (prizes.some((p) => p.sent_at && !p.received_at)) return 'sent'
  if (prizes.length > 0 && prizes.every((p) => p.received_at)) return 'done'
  return hasAccount ? 'waiting' : 'form'
}

/** Un numéro Mobile Money du Cameroun : 9 chiffres, commence par 6. */
export const cleanNumber = (s: string) => s.replace(/\D/g, '')
export const isMobileNumber = (s: string) => /^6\d{8}$/.test(cleanNumber(s))

/** « Awa, Bello et Chantal » : ceux qui se partagent la Prime. */
export function namesLabel(names: string[]) {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} et ${names[names.length - 1]}`
}

/** « À 3 points du podium », pour celui qui n'y est pas. */
export function podiumGap(third: number | undefined, mine: number) {
  if (third == null) return null
  const gap = third - mine
  if (gap <= 0) return 'À égalité avec le podium'
  return `À ${gap} point${gap > 1 ? 's' : ''} du podium`
}

const dayMonth = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Africa/Douala' })
/** « Envoyé le 1er février ». */
export function sentLine(iso: string) {
  const [day, month] = dayMonth.format(new Date(iso)).split(' ')
  return `Envoyé le ${day === '1' ? '1er' : day} ${month}`
}
