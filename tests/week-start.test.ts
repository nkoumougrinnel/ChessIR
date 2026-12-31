import { describe, expect, it } from 'vitest'
import { isWeekStart, nextMonday, nextWeekStart, weekRange } from '../src/lib/format'

// Dates locales (mois de 0 à 11) : nextWeekStart raisonne en jours, sans heure.
const day = (y: number, m: number, d: number) => new Date(y, m - 1, d, 15, 30)

describe('la semaine commence le dimanche (janvier 2027)', () => {
  it('propose le prochain dimanche, ou aujourd’hui si on est dimanche', () => {
    expect(nextWeekStart(day(2026, 12, 31))).toBe('2027-01-03') // jeudi → dimanche 3
    expect(nextWeekStart(day(2027, 1, 2))).toBe('2027-01-03') // samedi → lendemain
    expect(nextWeekStart(day(2027, 1, 3))).toBe('2027-01-03') // dimanche → le jour même
    expect(nextWeekStart(day(2027, 1, 4))).toBe('2027-01-10') // lundi → dimanche suivant
  })

  it('ne propose jamais une date avant la fin de la semaine précédente', () => {
    // Semaine du 3 janvier publiée : la suivante ne peut pas commencer avant le 10.
    expect(nextWeekStart(day(2027, 1, 5), '2027-01-10')).toBe('2027-01-10')
    // Après une semaine qui commençait un lundi (décembre), on va au dimanche suivant.
    expect(nextWeekStart(day(2026, 12, 1), '2026-12-07')).toBe('2026-12-13')
    // Une limite déjà passée ne compte plus.
    expect(nextWeekStart(day(2027, 1, 12), '2027-01-10')).toBe('2027-01-17')
  })

  it('accepte le dimanche et refuse les autres jours', () => {
    expect(isWeekStart('2027-01-03')).toBe(true)
    expect(isWeekStart('2027-01-05')).toBe(false) // mardi
    expect(isWeekStart('2027-01-04')).toBe(false) // lundi : réservé aux anciennes semaines
  })

  it('affiche la semaine du dimanche au samedi, et décembre comme avant', () => {
    expect(weekRange('2027-01-03')).toBe('03/01 – 09/01')
    expect(weekRange('2026-11-30')).toBe('30/11 – 06/12')
    expect(weekRange('2026-12-21', 'christmas')).toBe('21/12 – 31/12')
  })

  it('la semaine de Noël garde son lundi', () => {
    expect(nextMonday(day(2026, 12, 17))).toBe('2026-12-21')
  })
})
