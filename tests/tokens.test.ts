import { describe, expect, it } from 'vitest'
import { groupByDay, signed, tokensWord } from '../src/features/tokens/rules'

describe('jetons', () => {
  it('écrit les montants avec un vrai signe moins', () => {
    expect([signed(3), signed(-8)]).toEqual(['+3', '−8'])
    expect([tokensWord(1), tokensWord(14), tokensWord(-8)]).toEqual(['jeton', 'jetons', 'jetons'])
  })

  it('groupe par jour à l’heure de Yaoundé, le plus récent d’abord', () => {
    const days = groupByDay([
      { id: 1, amount: -8, label: 'Boutique, cadre de photo', created_at: '2027-01-08T12:00:00Z' },
      { id: 2, amount: 1, label: 'Match joué à l’heure', created_at: '2027-01-10T21:30:00Z' },
      { id: 3, amount: 2, label: 'Victoire contre De Ben', created_at: '2027-01-10T21:30:00Z' },
      // 23 h 30 UTC le 10 = 0 h 30 le 11 à Yaoundé
      { id: 4, amount: 3, label: '3 victoires de suite', created_at: '2027-01-10T23:30:00Z' },
    ])
    expect(days.map((d) => [d.title, d.total])).toEqual([['Lundi 11', 3], ['Dimanche 10', 3], ['Vendredi 8', -8]])
    expect(days[1].moves.map((m) => m.id)).toEqual([3, 2])
  })
})
