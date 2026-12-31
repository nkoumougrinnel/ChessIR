/**
 * Le Roi et les 12 Ombres : règles d'affichage, fonctions pures
 * (testées dans tests/shadows.test.ts).
 */
import { SHADOW_MASKS, type ShadowMask } from './masks'

export const KING_PLACE = 0
export const SHADOW_COUNT = 12
/** Ombres hautes : 1 à 6 (en or, comme le Roi) ; basses : 7 à 12. */
export const LAST_HIGH_PLACE = 6
export const ALL_PLACES = Array.from({ length: SHADOW_COUNT + 1 }, (_, i) => i)
const DAY_MS = 86_400_000

export const isHighPlace = (place: number) => place <= LAST_HIGH_PLACE

export function maskFor(place: number): ShadowMask {
  const mask = SHADOW_MASKS.find((m) => m.place === place)
  if (!mask) throw new Error(`Place inconnue : ${place}`)
  return mask
}

/** « Le Roi », « 1re », « 10e ». */
export function placeLabel(place: number): string {
  if (place === KING_PLACE) return 'Le Roi'
  return place === 1 ? '1re' : `${place}e`
}

/** Jours entiers passés sous le masque (au moins 0). */
export function daysHeld(since: string, now: Date = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(since).getTime()) / DAY_MS))
}

/** « Ombre de l'Eau, 6 jours » ; le jour de la prise : « Ombre de l'Eau, depuis aujourd'hui ». */
export function heldLine(place: number, since: string, now: Date = new Date()): string {
  const d = daysHeld(since, now)
  const held = d === 0 ? "depuis aujourd'hui" : `${d} jour${d > 1 ? 's' : ''}`
  return `${maskFor(place).name}, ${held}`
}

/** Un joueur ne peut occuper qu'une place : renvoie les places en double, s'il y en a. */
export function duplicatePlaces(slots: Array<string | null>): number[] {
  const seen = new Map<string, number>()
  const dup: number[] = []
  slots.forEach((id, place) => {
    if (!id) return
    if (seen.has(id)) dup.push(place)
    else seen.set(id, place)
  })
  return dup
}

/** « le Néant », « la Foudre », « l’Eau » : le masque sans « Ombre de ». */
export function maskNoun(name: string): string {
  return name
    .replace(/^(Ombre|Roi) du /, 'le ')
    .replace(/^(Ombre|Roi) de la /, 'la ')
    .replace(/^(Ombre|Roi) de l’/, 'l’')
}
