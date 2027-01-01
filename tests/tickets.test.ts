import { describe, expect, it } from 'vitest'
import { duelStake, defensesOf, maskMoment } from '../src/features/tickets/duel'
import { deadlineLabel, duelTag, hasTickets, formLine, nextDuelNight, nightName, targetsLine, ticketStatus, ticketsTitle } from '../src/features/tickets/rules'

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

describe('tickets : les soirs', () => {
  it('jusqu’au samedi 16, pas pendant ni après la semaine des équipes', () => {
    expect(['2027-01-06', '2027-01-09', '2027-01-13', '2027-01-16'].every(hasTickets)).toBe(true)
    expect(hasTickets('2027-01-20')).toBe(false) // semaine des équipes
    expect(hasTickets('2027-01-27')).toBe(false) // duels de titres
    expect(hasTickets('2027-01-30')).toBe(false) // le Roi
  })
})

describe('tickets : choisir son Ombre', () => {
  const now = Date.parse('2027-01-09T10:00:00Z')
  it('dit si le ticket est ouvert, choisi ou expiré', () => {
    expect(ticketStatus({ target_place: null, choose_until: '2027-01-09T11:00:00Z' }, now)).toBe('open')
    expect(ticketStatus({ target_place: null, choose_until: '2027-01-09T09:00:00Z' }, now)).toBe('expired')
    expect(ticketStatus({ target_place: 8, choose_until: '2027-01-09T09:00:00Z' }, now)).toBe('chosen')
    expect(deadlineLabel('border')).toBe('10 h')
    expect(deadlineLabel('awake')).toBe('Midi')
  })

  it('écrit qui attaque et qui est défié sur la liste des Ombres', () => {
    const duels = [
      { attacker: 'a7', attacker_place: 7, target_place: 5 },
      { attacker: 'eveille', attacker_place: null, target_place: 10 },
    ]
    const nameOf = (id: string) => (id === 'eveille' ? 'Marius' : '?')
    expect(duelTag(5, duels, nameOf)).toBe('défiée par la 7e')
    expect(duelTag(7, duels, nameOf)).toBe('attaque la 5e')
    expect(duelTag(10, duels, nameOf)).toBe('défiée par Marius')
    expect(duelTag(3, duels, nameOf)).toBeNull()
  })
})

describe('duel : la place en jeu', () => {
  const places: Record<string, number | null> = { attaquant: 10, ombre: 8 }
  const placeOf = (id: string) => places[id] ?? null
  const duel = { white_id: 'attaquant', black_id: 'ombre' }
  it('est celle de l’Ombre défiée tant que le défiant n’a pas gagné', () => {
    expect(duelStake({ ...duel, status: 'scheduled', result: null }, placeOf)).toBe(8)
    expect(duelStake({ ...duel, status: 'validated', result: 'draw' }, placeOf)).toBe(8)
  })
  it('passe au défiant après sa victoire, une fois les places échangées', () => {
    const swapped = (id: string) => ({ attaquant: 8, ombre: 10 } as Record<string, number>)[id] ?? null
    expect(duelStake({ ...duel, status: 'validated', result: 'white_win' }, swapped)).toBe(8)
  })
})

describe('après un duel', () => {
  const duel = (result: 'white_win' | 'black_win' | 'draw', status: 'validated' | 'pending' = 'validated') =>
    ({ stage: 'duel' as const, status, result, black_id: 'ombre' })
  it('le défiant gagne un masque, l’Ombre perd ou garde le sien', () => {
    expect(maskMoment(duel('white_win'), 'white')).toBe('won')
    expect(maskMoment(duel('white_win'), 'black')).toBe('lost')
    expect(maskMoment(duel('black_win'), 'black')).toBe('kept')
    expect(maskMoment(duel('draw'), 'black')).toBe('kept')
    expect(maskMoment(duel('black_win'), 'white')).toBeNull()
  })
  it('rien tant que le duel n’est pas validé, ni hors duel', () => {
    expect(maskMoment(duel('white_win', 'pending'), 'white')).toBeNull()
    expect(maskMoment({ stage: null, status: 'validated', result: 'white_win' }, 'white')).toBeNull()
  })
  it('compte les défenses réussies de l’Ombre', () => {
    expect(defensesOf([duel('black_win'), duel('draw'), duel('white_win'), duel('black_win', 'pending')], 'ombre')).toBe(2)
    expect(defensesOf([duel('black_win')], 'autre')).toBe(0)
  })
})
