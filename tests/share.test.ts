import { describe, expect, it } from 'vitest'
import { canShareResult, isLastDayOfMonth, longDay, ratingDelta, standingsRows } from '../src/features/share/rules'
import type { StandingRow } from '../src/lib/types'

const row = (rank: number) => ({ participant_id: `p${rank}`, rank, points: 40 - rank }) as StandingRow

describe('partages', () => {
  it('ne partage jamais une décision de l’organisateur ni un résultat contesté', () => {
    expect(canShareResult('validated', [{ action: 'declare' }, { action: 'confirm' }])).toBe(true)
    expect(canShareResult('validated', [{ action: 'declare' }, { action: 'contest' }, { action: 'admin_set' }])).toBe(false)
    expect(canShareResult('validated', [{ action: 'admin_set' }])).toBe(false)
    expect(canShareResult('pending', [{ action: 'declare' }])).toBe(false)
  })

  it('montre les 8 premiers, ou les 7 premiers et moi', () => {
    const rows = Array.from({ length: 12 }, (_, i) => row(i + 1))
    expect(standingsRows(rows, 'p3').map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 8])
    expect(standingsRows(rows, 'p11').map((r) => r.rank)).toEqual([1, 2, 3, 4, 5, 6, 7, 11])
  })

  it('écrit la date, la note gagnée, et sait quand offrir « Mon mois »', () => {
    expect(longDay('2027-01-12')).toBe('Mardi 12 janvier')
    expect([ratingDelta(1051, 1009), ratingDelta(990, 1000), ratingDelta(null, 1000)]).toEqual(['+42', '−10', null])
    expect(isLastDayOfMonth(new Date('2027-01-31T10:00:00Z'))).toBe(true)
    expect(isLastDayOfMonth(new Date('2027-01-30T10:00:00Z'))).toBe(false)
  })
})
