import { describe, expect, it } from 'vitest'
import { ITEMS, buyState, currentMonth } from '../src/features/shop/items'
import { jokerState } from '../src/features/shop/rules'

describe('boutique', () => {
  it('a les prix du cahier', () => {
    expect(Object.values(ITEMS).map((i) => [i.key, i.price])).toEqual([['poster', 10], ['phrase', 6], ['frame', 8], ['victory', 12], ['joker', 15]])
  })

  it('dit ce qu’il restera, ou ce qui manque', () => {
    expect(buyState(10, 14, false)).toEqual({ kind: 'buy', left: 4 })
    expect(buyState(15, 14, false)).toEqual({ kind: 'short', missing: 1 })
    expect(buyState(8, 0, true)).toEqual({ kind: 'owned' })
  })

  it('compte le mois à l’heure de Yaoundé', () => {
    expect(currentMonth(new Date('2027-01-31T22:30:00Z'))).toBe('2027-01-01')
    expect(currentMonth(new Date('2027-01-31T23:30:00Z'))).toBe('2027-02-01')
  })
})

describe('joker de report', () => {
  const joker = { id: 'j', item: 'joker' as const, variant: null, used_at: null, removed_at: null }
  const at = (date: string, hour: number) => ({ date, minutes: hour * 60 })
  it('sert le jour du match, avant 18 h, une fois', () => {
    expect(jokerState(joker, '2027-01-12', at('2027-01-12', 17))).toBe('available')
    expect(jokerState(joker, '2027-01-12', at('2027-01-12', 18))).toBe('too-late')
    expect(jokerState(joker, '2027-01-14', at('2027-01-12', 10))).toBe('not-today')
    expect(jokerState({ ...joker, used_at: '2027-01-05T10:00:00Z' }, '2027-01-12', at('2027-01-12', 10))).toBe('used')
    expect(jokerState(undefined, '2027-01-12', at('2027-01-12', 10))).toBe('none')
  })
})
