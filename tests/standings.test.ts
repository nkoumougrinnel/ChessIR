import { describe, expect, it } from 'vitest'
import { rankJourney } from '../src/features/me/rules'
import { bigScore, lastOutcomes, shadowLabel } from '../src/features/match/rules'
import { hasResults, myPlace, ofName, orderStandings, ordinal, recordLine, weekTitle } from '../src/features/standings/rules'

const row = (id: string, rank: number, points: number) => ({ participant_id: id, rank, points, display_name: id })

describe('classement', () => {
  it('garde l’ordre du serveur, puis la meilleure note à rang égal', () => {
    const rating: Record<string, number> = { a: 900, b: 1200, c: 1000 }
    const out = orderStandings([row('a', 2, 3), row('c', 1, 6), row('b', 2, 3)], (id) => rating[id])
    expect(out.map((r) => r.participant_id)).toEqual(['c', 'b', 'a'])
  })

  it('écrit les rangs et élide « de »', () => {
    expect([ordinal(1), ordinal(3)]).toEqual(['1er', '3e'])
    expect(ofName('Ayano-ko')).toBe('d’Ayano-ko')
    expect(ofName('Sheitan')).toBe('de Sheitan')
  })

  it('donne l’écart avec le joueur au-dessus', () => {
    const rows = [row('Sheitan', 1, 40), row('Ayano-ko', 2, 33), row('moi', 3, 31), row('Ben', 4, 31)]
    expect(myPlace(rows, 'moi')).toEqual({ rank: 3, points: 31, line: 'À 2 points d’Ayano-ko' })
    expect(myPlace(rows, 'Ben')?.line).toBe('À égalité avec moi')
    expect(myPlace(rows, 'Sheitan')?.line).toBe('7 points d’avance')
    expect(myPlace(rows, 'personne')).toBeNull()
  })

  it('attend le premier résultat validé', () => {
    expect(hasResults([{ status: 'scheduled' }, { status: 'pending' }])).toBe(false)
    expect(hasResults([{ status: 'validated' }])).toBe(true)
  })
})

describe('courbe des places', () => {
  it('résume le parcours', () => {
    expect(rankJourney([13, 6, 3, 3])).toBe('De la 13e à la 3e place')
    expect(rankJourney([3, 5, 3])).toBe('Toujours 3e')
    expect(rankJourney([4, 1])).toBe('De la 4e à la 1re place')
    expect(rankJourney([7])).toBeNull()
  })
})

describe('fiche d’un match', () => {
  const m = (w: string, b: string, result: 'white_win' | 'black_win' | 'draw' | null, play_date: string, status = 'validated') => ({
    white_id: w, black_id: b, result, play_date, status,
  })
  it('garde les 3 derniers résultats validés, dans l’ordre', () => {
    const ms = [
      m('a', 'x', 'white_win', '2027-01-03'),
      m('y', 'a', 'white_win', '2027-01-05'),
      m('a', 'z', 'draw', '2027-01-07'),
      m('a', 'w', 'black_win', '2027-01-10'),
      m('a', 'v', null, '2027-01-12', 'scheduled'),
    ]
    expect(lastOutcomes('a', ms)).toEqual(['loss', 'draw', 'loss'])
    expect(lastOutcomes('nobody', ms)).toEqual([])
  })
  it('écrit le masque et le score', () => {
    expect([shadowLabel(1), shadowLabel(6), shadowLabel(null)]).toEqual(['1re Ombre', '6e Ombre', 'Éveillé'])
    expect(bigScore('black_win')).toEqual(['0', '1'])
    expect(bigScore('draw')).toEqual(['½', '½'])
  })
})

describe('classement de la semaine', () => {
  it('donne le bilan sans les défaites', () => {
    expect(recordLine(3, 0)).toBe('3 victoires')
    expect(recordLine(2, 1)).toBe('2 victoires, 1 nulle')
    expect(recordLine(0, 1)).toBe('1 nulle')
    expect(recordLine(0, 0)).toBe('Aucun point')
  })
  it('titre la semaine par son premier jour', () => {
    expect(weekTitle('2027-01-10')).toBe('Semaine du 10')
    expect(weekTitle('2027-02-01')).toBe('Semaine du 1er')
  })
})
