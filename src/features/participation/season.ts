/**
 * Repères de la saison de janvier 2027, affichés sur les écrans d'inscription.
 * Le serveur ne s'en sert pas : ils ne décident de rien, ils informent.
 */
export const SEASON = {
  name: 'janvier',
  dates: '3 au 31 janvier',
  firstMatch: 'Dimanche 3, 22 h',
  rhythm: '3 soirs par semaine, 22 h',
  fee: '500 FCFA',
  /** Un joueur de décembre joue tout de suite et paie avant cette date. */
  returningPayBy: 'samedi 9',
  /** Même date, pour savoir jusqu'à quand rappeler la cotisation sur « Ce soir ». */
  returningPayByDate: '2027-01-09',
  minimumAge: 18,
} as const
