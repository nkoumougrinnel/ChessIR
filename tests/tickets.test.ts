import { describe, expect, it } from 'vitest'
import { formLine, nextDuelNight, nightName, targetsLine, ticketsTitle } from '../src/features/tickets/rules'

describe('tickets : textes et dates', () => {
  it('prépare le soir même un mercredi ou un samedi, sinon le prochain', () => {
    expect(nextDuelNight('2027-01-05')).toBe('2027-01-06') // mardi → mercredi
    expect(nextDuelNight('2027-01-06')).toBe('2027-01-06')
    expect(nextDuelNight('2027-01-07')).toBe('2027-01-09') // jeudi → samedi
    expect(nightName('2027-01-06')).toBe('Duels Inter')
    expect(nightName('2027-01-09')).toBe('Duels du samedi')
  })

  it('écrit le titre et les victoires comme la maquette', () => {
    expect(ticketsTitle(3, '2027-01-13', '2027-01-12')).toBe('3 tickets pour demain')
    expect(ticketsTitle(1, '2027-01-13', '2027-01-13')).toBe('1 ticket pour ce soir')
    expect(ticketsTitle(2, '2027-01-13', '2027-01-10')).toBe('2 tickets pour mercredi 13')
    expect(formLine(3, 3)).toBe('3 victoires sur 3')
    expect(formLine(1, 2)).toBe('1 victoire sur 2')
  })

  it('dit qui chaque ticket peut défier', () => {
    expect(targetsLine('inter_high', 2)).toBe('Peut défier la 1re')
    expect(targetsLine('inter_high', 5)).toBe('Peut défier 2e, 3e ou 4e')
    expect(targetsLine('inter_low', 12)).toBe('Peut défier 7e, 8e ou 9e')
    expect(targetsLine('border', 8)).toBe('Peut défier 4e, 5e ou 6e')
    expect(targetsLine('awake', null)).toBe('Peut défier une Ombre basse libre')
  })
})
