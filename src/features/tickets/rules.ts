/**
 * Les tickets pour un duel : textes et dates. Le serveur décide qui a droit à
 * un ticket (ticket_candidates) ; ici, seulement ce que l'écran affiche.
 */
import { placeLabel } from '../shadows/rules'
import { SEASON } from '../participation/season'

export type TicketKind = 'inter_low' | 'inter_high' | 'border' | 'awake'

const WEDNESDAY = 3
const SATURDAY = 6
const DUEL_NIGHTS = [WEDNESDAY, SATURDAY]
const DAY = 86_400_000
/** Une Ombre haute défie au plus 3 places au-dessus d'elle. */
const HIGH_REACH = 3
const INTER_LOW_TARGETS = [7, 8, 9]
const BORDER_TARGETS = [4, 5, 6]

/** Ordre des sections sur l'écran d'envoi. */
export const KIND_ORDER: TicketKind[] = ['inter_high', 'inter_low', 'border', 'awake']

export const SECTION_TITLE: Record<TicketKind, string> = {
  inter_high: 'Entre hautes',
  inter_low: 'Entre basses',
  border: 'Frontière',
  awake: 'Éveil',
}

const dayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay()
const addDays = (date: string, days: number) => new Date(Date.parse(`${date}T12:00:00Z`) + days * DAY).toISOString().slice(0, 10)

/** Le soir de duel à préparer : aujourd'hui si c'est un mercredi ou un samedi, sinon le prochain. */
export function nextDuelNight(today: string): string {
  let date = today
  while (!DUEL_NIGHTS.includes(dayOf(date))) date = addDays(date, 1)
  return date
}

/**
 * Les tickets s'arrêtent à la semaine des équipes : ensuite, le mercredi 27 est aux
 * duels de titres et le samedi 30 au Roi. Soirs de tickets en janvier : 6, 9, 13 et 16.
 */
export const hasTickets = (duelNight: string) => duelNight < SEASON.teamWeekStart

/** « Duels Inter » le mercredi, « Duels du samedi » le samedi. */
export const nightName = (date: string) => (dayOf(date) === WEDNESDAY ? 'Duels Inter' : 'Duels du samedi')

/** « ce soir », « demain » ou « mercredi 13 ». */
export function whenLabel(date: string, today: string): string {
  if (date === today) return 'ce soir'
  if (date === addDays(today, 1)) return 'demain'
  return new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))
}

/** « 3 tickets pour demain », « 1 ticket pour mercredi 13 ». */
export const ticketsTitle = (count: number, date: string, today: string) =>
  `${count} ticket${count > 1 ? 's' : ''} pour ${whenLabel(date, today)}`

/** « 3 victoires sur 3 », « 1 victoire sur 2 ». */
export const formLine = (wins: number, played: number) => `${wins} victoire${wins > 1 ? 's' : ''} sur ${played}`

function choiceList(places: number[]): string {
  const labels = places.map(placeLabel)
  if (labels.length === 1) return `la ${labels[0]}`
  return `${labels.slice(0, -1).join(', ')} ou ${labels[labels.length - 1]}`
}

/** « Peut défier 7e, 8e ou 9e », « Peut défier la 1re ». */
export function targetsLine(kind: TicketKind, place: number | null): string {
  if (kind === 'awake' || place === null) return 'Peut défier une Ombre basse libre'
  if (kind === 'inter_low') return `Peut défier ${choiceList(INTER_LOW_TARGETS)}`
  if (kind === 'border') return `Peut défier ${choiceList(BORDER_TARGETS)}`
  const above = Array.from({ length: HIGH_REACH }, (_, i) => place - HIGH_REACH + i).filter((p) => p >= 1)
  return `Peut défier ${choiceList(above)}`
}

/** Nom du ticket, en haut de la carte dorée. */
export const KIND_NAME: Record<TicketKind, string> = {
  inter_low: 'Ticket Inter',
  inter_high: 'Ticket Inter',
  border: 'Ticket Frontière',
  awake: 'Ticket d’Éveil',
}

export type TicketStatus = 'open' | 'chosen' | 'expired'

/** Ouvert tant qu'il n'est ni choisi ni passé l'heure limite. */
export function ticketStatus(t: { target_place: number | null; choose_until: string }, now: number): TicketStatus {
  if (t.target_place !== null) return 'chosen'
  return Date.parse(t.choose_until) > now ? 'open' : 'expired'
}

/** « Midi » ou « 10 h » : l'heure limite écrite sur le ticket. */
export const deadlineLabel = (kind: TicketKind) => (kind === 'border' ? '10 h' : 'Midi')

/** « défiée par la 7e » (ou par le nom d'un Éveillé) / « attaque la 5e » ; null = pas de duel. */
export function duelTag(
  place: number,
  duels: Array<{ attacker: string; attacker_place: number | null; target_place: number }>,
  nameOf: (profileId: string) => string,
): string | null {
  const defended = duels.find((d) => d.target_place === place)
  if (defended) return `défiée par ${defended.attacker_place === null ? nameOf(defended.attacker) : `la ${placeLabel(defended.attacker_place)}`}`
  const attack = duels.find((d) => d.attacker_place === place)
  return attack ? `attaque la ${placeLabel(attack.target_place)}` : null
}
