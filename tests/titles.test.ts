import { describe, expect, it } from 'vitest'
import { choiceLine, handsLine, servedLine, settled, targetPlaces, titlePhase, togglePick } from '../src/features/titles/rules'

const W = { play_date: '2027-01-24', opens: '2027-01-24T11:00:00Z', closes: '2027-01-24T14:00:00Z' }

describe('les duels de fin de saison', () => {
  it('suit les heures du choix', () => {
    expect(titlePhase(Date.parse(W.opens) - 1, W)).toBe('before')
    expect(titlePhase(Date.parse(W.opens), W)).toBe('choose')
    expect(titlePhase(Date.parse(W.closes), W)).toBe('set')
    expect(titlePhase(0, null)).toBe('none')
  })

  it('les cibles : basses le dimanche, hautes le mercredi', () => {
    expect(targetPlaces('elus')).toEqual([7, 8, 9, 10, 11, 12])
    expect(targetPlaces('titres')).toEqual([1, 2, 3, 4, 5, 6])
  })

  it('touche-les dans ton ordre', () => {
    expect(togglePick([], 9)).toEqual([9])
    expect(togglePick([9, 7], 11)).toEqual([9, 7, 11])
    expect(togglePick([9, 7, 11], 7)).toEqual([9, 11])
  })

  it('les textes', () => {
    expect(servedLine('elus', 1, null, 1)).toBe('Ton équipe a gagné la semaine : tu es servi en premier.')
    expect(servedLine('elus', 2, null, 4)).toBe('Ton équipe est 4e de la semaine : tu es servi en 2e.')
    expect(servedLine('titres', 1, 7, null)).toBe('Tu es la 7e Ombre : tu es servi en premier.')
    expect(choiceLine([9, 7], 9)).toBe('ton premier choix')
    expect(choiceLine([9, 7], 7)).toBe('ton 2e choix')
    expect(choiceLine(null, 7)).toBe('choisi par l’app')
    expect(handsLine(0)).toBe('Aucun masque ne change de main')
    expect(handsLine(1)).toBe('1 masque change de main')
    expect(handsLine(2)).toBe('2 masques changent de main')
    expect(settled({ status: 'validated', result: 'draw' })).toBe(true)
    expect(settled({ status: 'pending', result: 'draw' })).toBe(false)
  })
})
