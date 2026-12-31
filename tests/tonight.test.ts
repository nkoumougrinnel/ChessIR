import { describe, expect, it } from 'vitest'
import { eveningClock, minutesToDeadline } from '../src/features/tonight/clock'
import { tonightState, type TonightInput } from '../src/features/tonight/state'

// Yaoundé est en UTC+1 toute l'année : 22 h à Yaoundé = 21 h UTC.
const at = (hhmm: string, day = '2027-01-12') => new Date(`${day}T${hhmm}:00+01:00`)
const match = (patch: Partial<NonNullable<TonightInput['match']>> = {}) => ({
  playDate: '2027-01-12',
  status: 'scheduled' as const,
  declaredByMe: false,
  detected: false,
  ...patch,
})
const state = (patch: Partial<TonightInput> = {}) =>
  tonightState({ now: at('20:00'), hasDraw: true, match: match(), challenge: null, ...patch })

describe('heure de Yaoundé', () => {
  it('ne dépend pas du fuseau du téléphone', () => {
    expect(eveningClock(new Date('2027-01-12T21:00:00Z'))).toEqual({ date: '2027-01-12', minutes: 22 * 60 })
  })
  it('après minuit, c’est encore la soirée de la veille, jusqu’à 4 h', () => {
    expect(eveningClock(at('00:30', '2027-01-13'))).toEqual({ date: '2027-01-12', minutes: 24 * 60 + 30 })
    expect(eveningClock(at('04:00', '2027-01-13'))).toEqual({ date: '2027-01-13', minutes: 4 * 60 })
    expect(eveningClock(at('01:00', '2027-03-01')).date).toBe('2027-02-28')
  })
  it('temps restant avant 22 h 45', () => {
    expect(minutesToDeadline(22 * 60 + 4)).toBe(41)
    expect(minutesToDeadline(23 * 60)).toBe(0)
  })
})

describe('l’écran « Ce soir », une ligne par état', () => {
  it('pas de tirage', () => expect(state({ hasDraw: false })).toBe('no-draw'))

  it('repos : pas de match, ou mon match est un autre soir', () => {
    expect(state({ match: null })).toBe('rest')
    expect(state({ match: match({ playDate: '2027-01-14' }) })).toBe('rest')
  })

  it('journée, puis l’heure, puis la limite : bords 21 h 59, 22 h, 22 h 45, 22 h 46', () => {
    expect(state({ now: at('21:59') })).toBe('day')
    expect(state({ now: at('22:00') })).toBe('hour')
    expect(state({ now: at('22:45') })).toBe('hour')
    expect(state({ now: at('22:46') })).toBe('late')
    expect(state({ now: at('00:15', '2027-01-13') })).toBe('late')
  })

  it('défis : envoyé, reçu, sans réponse, en direct', () => {
    expect(state({ challenge: { phase: 'pending', mine: true } })).toBe('sent')
    expect(state({ challenge: { phase: 'pending', mine: false } })).toBe('challenged')
    expect(state({ challenge: { phase: 'expired', mine: true } })).toBe('expired')
    // Le défi expiré de l'adversaire ne me bloque pas : je peux défier à mon tour.
    expect(state({ now: at('22:10'), challenge: { phase: 'expired', mine: false } })).toBe('hour')
    expect(state({ challenge: { phase: 'live', mine: false } })).toBe('live')
  })

  it('résultat à confirmer : partie trouvée ou déclarée par l’adversaire', () => {
    expect(state({ match: match({ detected: true }), challenge: { phase: 'live', mine: true } })).toBe('to-confirm')
    expect(state({ match: match({ status: 'pending' }) })).toBe('to-confirm')
    expect(state({ match: match({ status: 'pending', declaredByMe: true }) })).toBe('waiting')
  })

  it('contesté, puis fini', () => {
    expect(state({ match: match({ status: 'disputed' }) })).toBe('disputed')
    expect(state({ match: match({ status: 'validated' }) })).toBe('done')
    expect(state({ match: match({ status: 'unplayed' }) })).toBe('done')
  })
})
