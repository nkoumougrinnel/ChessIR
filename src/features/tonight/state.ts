/**
 * « Ce soir » est une seule page dont le contenu change avec le moment.
 * Cette fonction pure reçoit l'heure, mon match du soir et le défi en cours,
 * et dit quel écran montrer. Testée dans tests/tonight.test.ts.
 */
import type { MatchStatus } from '../../lib/types'
import { DEFAULT_HOURS, eveningClock, type Hours } from './clock'

export type TonightState =
  | 'no-draw' // aucune semaine publiée
  | 'rest' // pas de match ce soir : la carte « Ton prochain match »
  | 'day' // mon match est ce soir, avant l'heure (22 h par défaut)
  | 'hour' // de l'heure à la limite (22 h 45 par défaut), pas encore joué
  | 'late' // après la limite, pas joué : l'organisateur décide (aucun forfait automatique)
  | 'sent' // mon défi attend sa réponse
  | 'challenged' // le défi de l'adversaire attend ma réponse
  | 'expired' // mon défi est resté sans réponse 5 minutes
  | 'live' // le défi est accepté : partie en direct
  | 'to-confirm' // une partie a été trouvée, ou l'adversaire a déclaré : à moi de confirmer
  | 'waiting' // j'ai déclaré : l'adversaire doit confirmer
  | 'disputed' // contesté : l'organisateur tranche
  | 'done' // résultat validé (ou décidé)

export interface TonightInput {
  now: Date
  hasDraw: boolean
  /** Mon match de ce soir, s'il y en a un (date du tour, AAAA-MM-JJ). */
  match: null | { playDate: string; status: MatchStatus; declaredByMe: boolean; detected: boolean; hours?: Hours }
  /** Le dernier défi de ce match, s'il est encore utile à l'écran. */
  challenge: null | { phase: 'pending' | 'live' | 'expired'; mine: boolean }
}

export function tonightState({ now, hasDraw, match, challenge }: TonightInput): TonightState {
  if (!hasDraw) return 'no-draw'
  const clock = eveningClock(now)
  if (!match || match.playDate !== clock.date) return 'rest'

  switch (match.status) {
    case 'validated':
    case 'unplayed':
      return 'done'
    case 'disputed':
      return 'disputed'
    case 'pending':
      return match.declaredByMe ? 'waiting' : 'to-confirm'
  }

  if (match.detected) return 'to-confirm'
  if (challenge?.phase === 'live') return 'live'
  if (challenge?.phase === 'pending') return challenge.mine ? 'sent' : 'challenged'
  if (challenge?.phase === 'expired' && challenge.mine) return 'expired'
  const hours = match.hours ?? DEFAULT_HOURS
  if (clock.minutes < hours.start) return 'day'
  return clock.minutes <= hours.deadline ? 'hour' : 'late'
}
