import { describe, expect, it } from 'vitest'
import { kFor, ratingStakes, signed } from '../src/lib/rating'

describe('enjeu de note', () => {
  it('à niveau égal : +16 / 0 / −16', () => expect(ratingStakes(1000, 1000)).toEqual({ win: 16, draw: 0, loss: -16 }))
  it('contre bien plus fort : gros gain possible, petite perte', () => {
    const s = ratingStakes(400, 1200)
    expect(s.win).toBe(32)
    expect(s.loss).toBe(0)
    expect(s.draw).toBe(16)
  })
  it('affichage signé', () => expect([signed(5), signed(-5), signed(0)]).toEqual(['+5', '−5', '±0']))
  it('semaine 1 : K = 60 (+30 / 0 / −30 à niveau égal)', () => expect(ratingStakes(1000, 1000, kFor(1))).toEqual({ win: 30, draw: 0, loss: -30 }))
  it('ensuite : K = 32', () => expect(kFor(2)).toBe(32))
})
