import { describe, expect, it } from 'vitest'
import { allSettled, boutState, boutTime, kingScore, nextBout } from '../src/features/king/rules'

const bout = (place: number, launched = false) => ({ match_id: `m${place}`, place, starts_at: '2027-01-29T21:15:00Z', launched_at: launched ? '2027-01-29T21:15:00Z' : null })

describe('le Roi descend', () => {
  it('l’état d’un combat : seule une victoire de l’Ombre bat le Roi', () => {
    expect(boutState(bout(12), undefined)).toBe('later')
    expect(boutState(bout(12, true), { status: 'scheduled', result: null })).toBe('live')
    expect(boutState(bout(12, true), { status: 'validated', result: 'white_win' })).toBe('beaten')
    expect(boutState(bout(12, true), { status: 'validated', result: 'draw' })).toBe('held')
    expect(boutState(bout(12, true), { status: 'pending', result: 'white_win' })).toBe('live')
  })

  it('le score, le combat suivant, la fin', () => {
    expect(kingScore(['held', 'held', 'beaten', 'live', 'later'])).toEqual({ king: 2, shadows: 1 })
    expect(nextBout([bout(10), bout(12, true), bout(11)])!.place).toBe(11)
    expect(nextBout([bout(12, true)])).toBeNull()
    expect(allSettled(['held', 'beaten'])).toBe(true)
    expect(allSettled(['held', 'live'])).toBe(false)
    expect(allSettled([])).toBe(false)
  })

  it('l’heure à Douala', () => {
    expect(boutTime('2027-01-29T21:00:00Z', 'Africa/Douala')).toBe('22 h')
    expect(boutTime('2027-01-29T21:15:00Z', 'Africa/Douala')).toBe('22 h 15')
  })
})
