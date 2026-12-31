import { describe, expect, it } from 'vitest'
import { SHADOW_MASKS } from '../src/features/shadows/masks'
import { ALL_PLACES, daysHeld, duplicatePlaces, heldLine, isHighPlace, maskFor, placeLabel, maskNoun } from '../src/features/shadows/rules'

describe('les 13 places', () => {
  it('chaque place a son masque, du Roi à la 12e', () => {
    expect(ALL_PLACES).toHaveLength(13)
    expect(SHADOW_MASKS.map((m) => m.place)).toEqual(ALL_PLACES)
    expect(maskFor(0).name).toBe('Roi du Soleil')
    expect(maskFor(10).name).toBe('Ombre de l’Eau')
    expect(() => maskFor(13)).toThrow()
  })

  it('or pour le Roi et les places 1 à 6, blanc doux de 7 à 12', () => {
    expect([0, 1, 6].every(isHighPlace)).toBe(true)
    expect([7, 12].some(isHighPlace)).toBe(false)
  })

  it('libellés', () => {
    expect(placeLabel(0)).toBe('Le Roi')
    expect(placeLabel(1)).toBe('1re')
    expect(placeLabel(10)).toBe('10e')
  })
})

describe('depuis quand', () => {
  const now = new Date('2027-01-09T20:00:00Z')
  it('compte les jours entiers sous le masque', () => {
    expect(daysHeld('2027-01-03T21:00:00Z', now)).toBe(5)
    expect(daysHeld('2027-01-10T00:00:00Z', now)).toBe(0) // horloge en avance : jamais négatif
    expect(heldLine(10, '2027-01-03T20:00:00Z', now)).toBe('Ombre de l’Eau, 6 jours')
    expect(heldLine(10, '2027-01-08T20:00:00Z', now)).toBe('Ombre de l’Eau, 1 jour')
    expect(heldLine(10, '2027-01-09T19:00:00Z', now)).toBe("Ombre de l’Eau, depuis aujourd'hui")
  })
})

describe('un joueur par place', () => {
  it('repère les doublons, ignore les places vides', () => {
    expect(duplicatePlaces(['a', 'b', null, null, 'c'])).toEqual([])
    expect(duplicatePlaces(['a', 'b', 'a', null, 'b'])).toEqual([2, 4])
  })
})

describe('maskNoun', () => {
  it('garde le masque sans « Ombre de »', () => {
    expect(maskNoun('Ombre du Néant')).toBe('le Néant')
    expect(maskNoun('Ombre de la Foudre')).toBe('la Foudre')
    expect(maskNoun('Ombre de l’Eau')).toBe('l’Eau')
    expect(maskNoun('Roi du Soleil')).toBe('le Soleil')
  })
})
