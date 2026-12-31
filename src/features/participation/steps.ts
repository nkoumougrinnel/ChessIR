/**
 * Quel écran montrer au joueur sur l'Accueil, selon où il en est dans son
 * inscription à la saison. Fonction pure : testée dans tests/participation.test.ts.
 */
export type ParticipantStatus = 'active' | 'pending' | 'suspended' | 'king'

export interface SeasonState {
  /** L'organisateur a ouvert les inscriptions du championnat courant. */
  registrationOpen: boolean
  /** Ma participation au championnat courant, s'il y en a une. */
  status: ParticipantStatus | null
  hasPhone: boolean
  /** Encore actif à la fin du championnat précédent (décembre). */
  isReturning: boolean
  /** Championnat pas terminé et aucune semaine encore tirée. */
  beforeFirstDraw: boolean
  /** Je suis le Roi : je ne joue pas le classement, donc pas d'inscription. */
  isKing: boolean
  /** Déjà vu, sur ce téléphone : l'écran « Chess IR a changé ». */
  seenNews: boolean
  /** Déjà vu, sur ce téléphone : l'écran « Tu es dans la saison ». */
  seenWelcome: boolean
}

export type SeasonStep =
  | 'none' // rien à montrer : l'Accueil habituel
  | 'news' // joueur de décembre : ce qui a changé
  | 'phone' // il manque le numéro WhatsApp
  | 'join' // « Tu joues en janvier ? » (revient tant qu'il n'a pas participé)
  | 'welcome' // « Tu es dans la saison », une seule fois, avant le premier tirage
  | 'pending' // inscrit, cotisation à vérifier

export function seasonStep(s: SeasonState): SeasonStep {
  if (s.status === 'pending') return 'pending'
  if (s.status === 'active') return s.seenWelcome || !s.beforeFirstDraw ? 'none' : 'welcome'
  if (s.status === 'suspended' || s.isKing || !s.registrationOpen) return 'none'
  if (s.isReturning && !s.seenNews) return 'news'
  if (!s.hasPhone) return 'phone'
  return 'join'
}
