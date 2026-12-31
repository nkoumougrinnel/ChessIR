/**
 * Ce qui se partage, et ce qui ne se partage jamais : ni numéro, ni paiement,
 * ni jetons, ni décision de l'organisateur (cahier du lot 3).
 */
import type { MatchLog, StandingRow } from '../../lib/types'

/** Actions du journal qui viennent de l'organisateur. */
const ORGANIZER_ACTIONS = new Set(['admin_set', 'admin_unplayed', 'admin_reset', 'admin_postpone'])

/** Un résultat se partage s'il est validé et que l'organisateur n'y a pas touché (ni contestation). */
export function canShareResult(status: string, log: Array<Pick<MatchLog, 'action'>>): boolean {
  return status === 'validated' && !log.some((l) => ORGANIZER_ACTIONS.has(l.action) || l.action === 'contest')
}

/** Lignes du classement sur l'image : les 8 premiers, ou les 7 premiers et moi si je suis plus loin. */
export const STANDINGS_ROWS = 8

export function standingsRows(rows: StandingRow[], myParticipantId: string | null): StandingRow[] {
  const sorted = [...rows].sort((a, b) => a.rank - b.rank)
  const top = sorted.slice(0, STANDINGS_ROWS)
  const mine = sorted.find((r) => r.participant_id === myParticipantId)
  if (!mine || top.includes(mine)) return top
  return [...sorted.slice(0, STANDINGS_ROWS - 1), mine]
}

/** « Mardi 12 janvier ». */
export function longDay(date: string): string {
  const s = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** « Janvier 2027 », pour le pied de l'image. */
export function monthLabel(date: Date = new Date()): string {
  const s = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric', timeZone: 'Africa/Douala' }).format(date)
  return s.charAt(0).toUpperCase() + s.slice(1)
}

/** « Mon mois » s'offre le dernier jour du mois (heure de Yaoundé), et après. */
export function isLastDayOfMonth(date: Date = new Date()): boolean {
  const day = (d: Date) => new Intl.DateTimeFormat('fr-CA', { timeZone: 'Africa/Douala' }).format(d)
  return day(date).slice(0, 7) !== day(new Date(date.getTime() + 86_400_000)).slice(0, 7)
}

/** « +42 », « −8 » : la note gagnée depuis le premier match du mois. */
export const ratingDelta = (now: number | null, first: number | null) =>
  now == null || first == null ? null : now - first >= 0 ? `+${now - first}` : `−${first - now}`

/** La note gagnée depuis mon premier match du classement général. */
export function monthRatingDelta(me: { id: string; rating: number | null }, matches: Array<{ stage: string | null; white_id: string; black_id: string | null; white_rating_at_draw: number | null; black_rating_at_draw: number | null }>) {
  const first = matches.find((m) => m.stage == null && (m.white_id === me.id || m.black_id === me.id))
  const firstRating = first ? (first.white_id === me.id ? first.white_rating_at_draw : first.black_rating_at_draw) : null
  return ratingDelta(me.rating, firstRating ?? null)
}
