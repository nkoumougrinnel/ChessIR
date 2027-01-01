import { describe, expect, it } from 'vitest'
import { maskLine, shelves } from '../src/features/distinctions/rules'
import type { Achievement } from '../src/lib/types'

const a = (id: string, edition: string | null, sort_order: number) =>
  ({ id, code: id, kind: 'distinction', name: id, description: '', icon: 'star', sort_order, active: true, edition }) as Achievement

describe('mes distinctions', () => {
  const all = [a('mur', 'jan2027', 40), a('serie', 'jan2027', 41), a('pilier', 'dec2026', 23), a('geant', 'dec2026', 21), a('premier', null, 1)]

  it('montre les six de janvier, et seulement les gagnées ailleurs', () => {
    const [jan, dec, always] = shelves(all, new Set(['serie', 'pilier', 'premier']))
    expect(jan.count).toBe('1 sur 2')
    expect(jan.items.map((i) => [i.achievement.id, i.unlocked])).toEqual([['mur', false], ['serie', true]])
    expect([dec.count, dec.items.map((i) => i.achievement.id)]).toEqual(['1 sur 2', ['pilier']])
    expect(always.count).toBe('1 gagnée')
  })

  it('une distinction retirée ne compte plus, sauf pour qui l’a gagnée', () => {
    const retired = { ...a('princes', 'dec2026', 22), active: false }
    expect(shelves([...all, retired], new Set(['pilier']))[1].count).toBe('1 sur 2')
    expect(shelves([...all, retired], new Set(['princes']))[1].count).toBe('1 sur 3')
  })

  it('écrit depuis quand on porte son masque', () => {
    expect(maskLine('2027-01-03T21:00:00Z', 2)).toBe('Depuis le 3 janvier, 2 défenses')
    expect(maskLine('2027-01-01T12:00:00Z', 0)).toBe('Depuis le 1er janvier, pas encore de défense')
  })
})
