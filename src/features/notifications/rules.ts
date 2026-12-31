/** Notifications : regroupement par jour, heure affichée, textes du serveur remis au tutoiement. */
import { TIMEZONE } from '../tonight/clock'

const MINUTE = 60_000
const HOUR = 60 * MINUTE

const dayKey = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TIMEZONE }).format(d)
const DAY_NAME = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric' })
const LONG_DAY = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, weekday: 'long', day: 'numeric', month: 'long' })
const CLOCK = new Intl.DateTimeFormat('fr-FR', { timeZone: TIMEZONE, hour: 'numeric', minute: '2-digit' })
const WEEK = 7

/** « Aujourd'hui », « Hier », « Dimanche 10 », puis « Lundi 30 novembre » au-delà d'une semaine. */
export function dayHeading(iso: string, now = new Date()): string {
  const d = new Date(iso)
  const days = Math.round((Date.parse(dayKey(now)) - Date.parse(dayKey(d))) / (24 * HOUR))
  if (days <= 0) return 'Aujourd’hui'
  if (days === 1) return 'Hier'
  const label = (days < WEEK ? DAY_NAME : LONG_DAY).format(d)
  return label.charAt(0).toUpperCase() + label.slice(1)
}

/** Non lue : « 1 min », « 9 h » ; lue : l'heure, « 18 h 05 ». */
export function timeLabel(iso: string, unread: boolean, now = Date.now()): string {
  if (unread) {
    const diff = Math.max(0, now - Date.parse(iso))
    if (diff < HOUR) return `${Math.max(1, Math.floor(diff / MINUTE))} min`
    if (diff < 24 * HOUR) return `${Math.floor(diff / HOUR)} h`
  }
  return CLOCK.format(new Date(iso)).replace(':', ' h ')
}

export type ChallengeNow = { pending: true; minutesLeft: number } | { pending: false; expired: boolean }

/** Les anciens textes du serveur vouvoient : on les remet à la façon de la saison. */
export function rewrite(n: { type: string; title: string; body: string | null }, challenge?: ChallengeNow): { title: string; body: string | null } {
  if (n.type === 'challenge') {
    const name = n.title.replace(/ vous défie !$/, '')
    if (challenge?.pending)
      return { title: `${name} t’a défié`, body: `Il t’attend encore ${Math.max(1, challenge.minutesLeft)} min sur Chess.com` }
    return { title: `${name} t’avait défié`, body: challenge?.expired ? 'Tu n’étais pas là, le défi a expiré' : 'Le défi est terminé' }
  }
  return { title: n.title, body: n.body === 'Votre adversaire est connu : bonne partie !' ? 'Ton adversaire est connu : bonne partie !' : n.body }
}

/**
 * Où mène une notification : un défi ramène à Ce soir, une décision de l'organisateur
 * ouvre l'écran Décision (le serveur pointe vers la fiche du match).
 */
export function linkOf(type: string, link: string): string {
  if (type === 'challenge') return '/'
  if (type === 'result_corrected' && /^\/matchs\/[^/]+$/.test(link)) return `${link}/decision`
  return link
}
