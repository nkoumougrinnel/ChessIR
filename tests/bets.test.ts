import { describe, expect, it } from 'vitest'
import { betOutcome, jetons, oddsText, payoutFor } from '../src/features/bets/rules'

const bet = { pick: 'black' as const, stake: 5, odds: 4.9, payout: 24, settled_at: '2027-01-06T22:30:00Z' }

describe('mises', () => {
  it('calcule le gain comme la maquette, plafonné à 100', () => {
    expect([oddsText(4.9), oddsText(10)]).toEqual(['Mise × 4,9', 'Mise × 10'])
    expect(payoutFor(5, 4.9)).toBe(24)
    expect(payoutFor(5, 1.3)).toBe(6)
    expect(payoutFor(3, 1.1)).toBe(3)
    expect(payoutFor(40, 4.9)).toBe(100)
    expect([jetons(1), jetons(24)]).toEqual(['1 jeton', '24 jetons'])
  })

  it('dit si la mise est gagnée, perdue ou rendue, une fois réglée', () => {
    expect(betOutcome({ status: 'validated', result: 'black_win', bet })).toBe('won')
    expect(betOutcome({ status: 'validated', result: 'white_win', bet: { ...bet, payout: 0 } })).toBe('lost')
    expect(betOutcome({ status: 'validated', result: 'draw', bet: { ...bet, payout: 5 } })).toBe('refunded')
    expect(betOutcome({ status: 'unplayed', result: null, bet: { ...bet, payout: 5 } })).toBe('refunded')
    expect(betOutcome({ status: 'scheduled', result: null, bet: { ...bet, payout: null, settled_at: null } })).toBeNull()
  })
})
