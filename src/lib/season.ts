/**
 * Thème de Noël : actif du 30/11 (début de DECEMBER CROWN) au 1er janvier inclus, sans réglage.
 * La saison de janvier démarre le 3 : plus de neige, de guirlande ni de bonnet dès le 2.
 */
export function isChristmasSeason(d = new Date()): boolean {
  const m = d.getMonth() + 1
  const day = d.getDate()
  return (m === 11 && day >= 30) || m === 12 || (m === 1 && day === 1)
}

/** Jour de fête particulier (carte spéciale sur l'Accueil). */
export function festiveDay(d = new Date()): 'christmas' | 'newyear-eve' | null {
  const m = d.getMonth() + 1
  const day = d.getDate()
  if (m === 12 && day === 25) return 'christmas'
  if (m === 12 && day === 31) return 'newyear-eve'
  return null
}
