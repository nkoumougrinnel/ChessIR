import { describe, expect, it } from 'vitest'
import { decisionAction, decisions, matchState, needsDecision, nextDayName, stateLabel } from '../src/features/organizer/rules'

const evening = (date: string, hour: number, minute = 0) => ({ date, minutes: hour * 60 + minute })

describe('organisateur : état des matchs', () => {
  it('passe « limite passée » après 22 h 45, ou les jours suivants', () => {
    const m = { status: 'scheduled' as const }
    expect(matchState(m, '2027-01-12', false, evening('2027-01-12', 22, 40))).toBe('not-started')
    expect(matchState(m, '2027-01-12', false, evening('2027-01-12', 22, 50))).toBe('late')
    expect(matchState(m, '2027-01-12', false, evening('2027-01-13', 9))).toBe('late')
    expect(matchState(m, '2027-01-12', true, evening('2027-01-12', 23))).toBe('live')
    expect(matchState({ status: 'disputed' }, '2027-01-12', false, evening('2027-01-12', 21))).toBe('disputed')
    expect(needsDecision('late') && needsDecision('disputed') && !needsDecision('live')).toBe(true)
  })

  it('écrit le score ou l’état comme la maquette', () => {
    expect(stateLabel('done', 'white_win')).toEqual({ text: '1 – 0', alert: false })
    expect(stateLabel('done', 'draw').text).toBe('½ – ½')
    expect(stateLabel('not-started', null)).toEqual({ text: 'Pas lancé', alert: true })
    expect(stateLabel('live', null)).toEqual({ text: 'En direct', alert: false })
  })
})

describe('organisateur : décisions', () => {
  it('reporte au lendemain et nomme le jour', () => {
    expect(nextDayName('2027-01-12')).toBe('Mercredi')
    expect(decisions('Ricko', 'Jovan', '2027-01-12').map((d) => d.label)).toEqual([
      'Ricko gagne', 'Jovan gagne', 'Nulle', 'Reporter à mercredi', 'Forfait de Ricko', 'Forfait de Jovan', 'Double forfait', 'Remettre à jouer',
    ])
  })

  it('un forfait donne la victoire à l’autre, le double forfait rend le match non joué', () => {
    expect(decisionAction('white_forfeit')).toEqual({ kind: 'set', result: 'black_win' })
    expect(decisionAction('black_forfeit')).toEqual({ kind: 'set', result: 'white_win' })
    expect(decisionAction('double_forfeit')).toEqual({ kind: 'unplayed' })
    expect(decisionAction('postpone')).toEqual({ kind: 'postpone' })
  })
})
