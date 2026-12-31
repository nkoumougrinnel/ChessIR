import { describe, expect, it } from 'vitest'
import { gameLine } from '../src/features/me/pills'

describe('gameLine', () => {
  it('nomme l’étape de la phase finale de décembre', () => {
    expect(gameLine({ play_date: '2026-12-24', stage: 'sf' })).toBe('24 décembre, demi-finale')
    expect(gameLine({ play_date: '2026-12-24', stage: 'qf' })).toBe('24 décembre, quart')
    expect(gameLine({ play_date: '2026-12-25', stage: 'third' })).toBe('25 décembre, 3e place')
  })
  it('donne la date seule hors phase finale', () => {
    expect(gameLine({ play_date: '2026-12-22', stage: 'survival' })).toBe('22 décembre')
    expect(gameLine({ play_date: '2027-01-10', stage: null })).toBe('10 janvier')
  })
})
