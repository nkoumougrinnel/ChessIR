/** « Mes distinctions » : janvier, décembre, et ce qui reste valable. Le serveur décerne. */
import type { Achievement } from '../../lib/types'

export const JANUARY = 'jan2027'
export const DECEMBER = 'dec2026'

export interface Shelf {
  title: string
  count: string
  items: Array<{ achievement: Achievement; unlocked: boolean }>
}

const plural = (n: number, w: string) => `${n} ${w}${n > 1 ? 's' : ''}`

/**
 * Janvier montre les six, gagnées ou non ; décembre et « Toujours valables »
 * ne montrent que celles gagnées (décembre rappelle combien il y en avait).
 */
export function shelves(all: Achievement[], earned: Set<string>): Shelf[] {
  // Une distinction retirée ne compte plus, sauf pour ceux qui l'ont gagnée.
  const of = (edition: string | null) =>
    all.filter((a) => a.edition === edition && (a.active || earned.has(a.id))).sort((x, y) => x.sort_order - y.sort_order)
  const january = of(JANUARY)
  const december = of(DECEMBER)
  const always = of(null)
  const won = (list: Achievement[]) => list.filter((a) => earned.has(a.id))
  return [
    {
      title: 'Janvier',
      count: `${won(january).length} sur ${january.length}`,
      items: january.map((a) => ({ achievement: a, unlocked: earned.has(a.id) })),
    },
    { title: 'Décembre', count: `${won(december).length} sur ${december.length}`, items: won(december).map((a) => ({ achievement: a, unlocked: true })) },
    { title: 'Toujours valables', count: plural(won(always).length, 'gagnée'), items: won(always).map((a) => ({ achievement: a, unlocked: true })) },
  ]
}

/** « Depuis le 3 janvier, 2 défenses ». */
export function maskLine(since: string, defenses: number): string {
  const date = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'Africa/Douala' }).format(new Date(since))
  const day = date.startsWith('1 ') ? date.replace(/^1 /, '1er ') : date
  return `Depuis le ${day}, ${defenses === 0 ? 'pas encore de défense' : plural(defenses, 'défense')}`
}
