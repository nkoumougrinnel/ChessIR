import { describe, expect, it } from 'vitest'
import {
  bestStreak,
  currentStreak,
  finalGameDayLine,
  lastMatchLine,
  matchesLeft,
  moveLine,
  podiumLine,
  seriesWithinReach,
  type GeneralGame,
} from '../src/features/finale/rules'

const row = (id: string, rank: number, points: number) => ({ participant_id: id, rank, points })
const table = [row('a', 1, 30), row('b', 2, 28), row('c', 3, 25), row('d', 4, 22), row('e', 5, 20), row('f', 6, 20)]
const game = (playDate: string, won: boolean, validatedAt = `${playDate}T22:30:00Z`): GeneralGame => ({ playDate, validatedAt, won })

describe('lundi 25', () => {
  it('deux matchs restent, donc 6 points', () => {
    expect(matchesLeft('2027-01-25')).toBe(2)
    expect(matchesLeft('2027-01-27')).toBe(1)
    expect(matchesLeft('2027-01-29')).toBe(0)
  })
  it('dit la distance au podium', () => {
    expect(podiumLine(table, 'f')).toBe('Tu es 6e, à 5 points du podium.')
    expect(podiumLine(table, 'b')).toBe('Tu es 2e, sur le podium.')
    expect(podiumLine([...table.slice(0, 3), row('d', 4, 25)], 'd')).toBe('Tu es 4e, à égalité avec le podium.')
    expect(podiumLine(table, 'z')).toBeNull()
  })
})

describe('La Série', () => {
  const three = [game('2027-01-19', false), game('2027-01-20', true), game('2027-01-21', true), game('2027-01-22', true)]
  it('compte les victoires de suite, dans l’ordre des soirs', () => {
    expect(currentStreak(three)).toBe(3)
    expect(currentStreak([...three].reverse())).toBe(3)
    expect(bestStreak([game('2027-01-05', true), game('2027-01-06', true), game('2027-01-07', false)])).toBe(2)
  })
  it('est à portée si les matchs qui restent suffisent', () => {
    expect(seriesWithinReach(three, 2)).toBe('Gagne tes 2 matchs')
    expect(seriesWithinReach([...three, game('2027-01-26', true)], 1)).toBe('Gagne ton dernier match')
    expect(seriesWithinReach(three.slice(0, 3), 2)).toBeNull()
  })
  it('ne s’affiche plus une fois gagnée', () => {
    const five = ['10', '11', '12', '13', '14'].map((d) => game(`2027-01-${d}`, true))
    expect(seriesWithinReach(five, 2)).toBeNull()
  })
})

describe('mardi 26 et jeudi 28', () => {
  it('mardi : les matchs qui restent', () => {
    expect(finalGameDayLine('2027-01-26', table, 'f')).toBe('Plus que 2 matchs ce mois-ci')
    expect(finalGameDayLine('2027-01-19', table, 'f')).toBeNull()
  })
  it('jeudi : ce que rapporte une victoire, en comptant prudemment', () => {
    expect(lastMatchLine(table, 'b')).toBe('Dernier match. Gagne et tu es 1er')
    expect(lastMatchLine(table, 'a')).toBe('Dernier match. Gagne et tu restes 1er')
    expect(lastMatchLine(table, 'd')).toBe('Dernier match du mois')
    expect(lastMatchLine(table, 'e')).toBe('Dernier match. Gagne et tu es 4e')
    expect(lastMatchLine([row('a', 1, 30), row('b', 2, 20)], 'b')).toBe('Dernier match du mois')
    expect(finalGameDayLine('2027-01-28', table, 'b')).toBe('Dernier match. Gagne et tu es 1er')
  })
})

describe('après le dernier match', () => {
  it('dit les places gagnées ou perdues', () => {
    expect(moveLine(6, 4)).toBe('Tu as gagné 2 places cette semaine.')
    expect(moveLine(3, 4)).toBe('Tu as perdu 1 place cette semaine.')
    expect(moveLine(4, 4)).toBe('Même place qu’en début de semaine.')
    expect(moveLine(undefined, 4)).toBeNull()
  })
})
