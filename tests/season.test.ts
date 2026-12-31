import { describe, expect, it } from 'vitest'
import { isChristmasSeason } from '../src/lib/season'

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h)

describe('thème de Noël', () => {
  it('actif du 30 novembre au 1er janvier inclus', () => {
    expect(isChristmasSeason(at(2026, 11, 29))).toBe(false)
    expect(isChristmasSeason(at(2026, 11, 30))).toBe(true)
    expect(isChristmasSeason(at(2026, 12, 31, 23))).toBe(true)
    expect(isChristmasSeason(at(2027, 1, 1, 23))).toBe(true)
  })

  it('plus de neige, de guirlande ni de bonnet dès le 2 janvier', () => {
    expect(isChristmasSeason(at(2027, 1, 2, 0))).toBe(false)
    expect(isChristmasSeason(at(2027, 1, 3, 22))).toBe(false)
    expect(isChristmasSeason(at(2027, 1, 6))).toBe(false)
  })
})
