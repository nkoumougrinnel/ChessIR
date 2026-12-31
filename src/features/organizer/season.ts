/** Organisateur, la saison : comment dire les réglages en une ligne. Fonctions pures. */
import type { TimeClass } from '../../lib/types'

const CADENCE: Record<TimeClass, string> = { rapid: 'Rapide', blitz: 'Blitz', bullet: 'Bullet', daily: 'Par jour' }

/** « Rapide, classée », « Rapide ou Blitz ». */
export function gameLabel(timeClasses: TimeClass[], ratedOnly: boolean): string {
  const cadences = timeClasses.map((c) => CADENCE[c]).join(' ou ') || 'Toutes cadences'
  return ratedOnly ? `${cadences}, classée` : cadences
}

/** 1320 → « 22 h », 1365 → « 22 h 45 » (minutes depuis minuit). */
export function hourLabel(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`
}

/** Le groupe WhatsApp accepte seulement un lien d’invitation (même règle que le serveur). */
export const isGroupLink = (url: string) => /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{10,40}$/.test(url.trim())
