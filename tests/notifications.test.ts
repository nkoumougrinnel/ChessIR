import { describe, expect, it } from 'vitest'
import { dayHeading, rewrite, timeLabel, linkOf } from '../src/features/notifications/rules'

const now = new Date('2027-01-12T15:00:00+01:00')

describe('notifications', () => {
  it('regroupe par jour, à l’heure de Douala', () => {
    expect(dayHeading('2027-01-12T00:30:00+01:00', now)).toBe('Aujourd’hui')
    expect(dayHeading('2027-01-11T23:10:00+01:00', now)).toBe('Hier')
    expect(dayHeading('2027-01-10T23:10:00+01:00', now)).toBe('Dimanche 10')
    expect(dayHeading('2026-12-30T20:00:00+01:00', now)).toBe('Mercredi 30 décembre')
  })
  it('donne le temps écoulé si non lue, l’heure sinon', () => {
    expect(timeLabel('2027-01-12T14:59:30+01:00', true, now.getTime())).toBe('1 min')
    expect(timeLabel('2027-01-12T06:00:00+01:00', true, now.getTime())).toBe('9 h')
    expect(timeLabel('2027-01-11T18:05:00+01:00', false, now.getTime())).toBe('18 h 05')
    expect(timeLabel('2027-01-11T03:08:00+01:00', false, now.getTime())).toBe('3 h 08')
  })
  it('remet les défis au tutoiement', () => {
    const n = { type: 'challenge', title: 'Abdourahim vous défie !', body: 'Rejoignez-le sur Chess.com dans les 5 minutes.' }
    expect(rewrite(n, { pending: true, minutesLeft: 4 })).toEqual({ title: 'Abdourahim t’a défié', body: 'Il t’attend encore 4 min sur Chess.com' })
    expect(rewrite(n, { pending: false, expired: true })).toEqual({ title: 'Abdourahim t’avait défié', body: 'Tu n’étais pas là, le défi a expiré' })
    expect(rewrite({ type: 'live', title: 'A contre B', body: 'x' })).toEqual({ title: 'A contre B', body: 'x' })
  })
})

describe('linkOf', () => {
  it('une décision ouvre l’écran Décision, un défi ramène à Ce soir', () => {
    expect(linkOf('result_corrected', '/matchs/abc')).toBe('/matchs/abc/decision')
    expect(linkOf('challenge', '/matchs/abc')).toBe('/')
    expect(linkOf('result', '/matchs/abc')).toBe('/matchs/abc')
  })
})
