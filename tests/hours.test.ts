import { describe, expect, it } from 'vitest'
import { hourLabel, hoursFromSettings, hoursOf, parseHour, toHHMM, validHours } from '../src/features/tonight/clock'

describe('l’heure des matchs', () => {
  it('lit et écrit le réglage', () => {
    expect(parseHour('21:30')).toBe(1290)
    expect(parseHour('21h')).toBeNull()
    expect(toHHMM(1290)).toBe('21:30')
    expect(hourLabel(1290)).toBe('21 h 30')
    expect(hoursFromSettings({})).toEqual({ start: 1320, deadline: 1365 })
    expect(hoursFromSettings({ match_start: '20:00', match_deadline: '20:45' })).toEqual({ start: 1200, deadline: 1245 })
  })

  it('prend l’heure du soir, 22 h par défaut', () => {
    expect(hoursOf({ start_minutes: 1200, deadline_minutes: 1245 })).toEqual({ start: 1200, deadline: 1245 })
    expect(hoursOf(null)).toEqual({ start: 1320, deadline: 1365 })
  })

  it('veut une limite après l’heure, au plus 3 heures après', () => {
    expect(validHours(1320, 1365)).toBe(true)
    expect(validHours(1320, 1320)).toBe(false)
    expect(validHours(1200, 1400)).toBe(false)
    expect(validHours(null, 1365)).toBe(false)
  })
})
