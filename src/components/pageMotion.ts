/** Le mouvement d'un changement d'écran : glisser en ouvrant, glisser à l'envers en revenant, fondre entre onglets. */
export type PageMotion = 'animate-page-in' | 'animate-page-back' | 'animate-tab' | ''

const TABS = new Set(['/', '/ombres', '/classement', '/profil', '/organiser'])

export function pageMotion(from: string | null, to: string, back: boolean): PageMotion {
  // Premier écran, même écran, ou espace organisateur : rien ne bouge.
  if (from === null || from === to || to.startsWith('/organiser')) return ''
  if (TABS.has(from) && TABS.has(to)) return 'animate-tab'
  return back ? 'animate-page-back' : 'animate-page-in'
}
