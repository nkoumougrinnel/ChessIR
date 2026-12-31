import { describe, expect, it } from 'vitest'
import { cleanNumber, isMobileNumber, podiumGap, prizeDetail, prizeFor, prizeStep, prizesLine, namesLabel, sentLine, type Prize } from '../src/features/podium/rules'

const prize = (o: Partial<Prize>): Prize => ({ id: 'x', participant_id: 'p', kind: 'place', place: 2, shares: 1, sent_at: null, reference: null, received_at: null, ...o })

describe('podium', () => {
  it('nomme les prix, places d’abord', () => {
    expect(prizesLine([prize({ kind: 'king', place: null, shares: 3 }), prize({ place: 2 })])).toBe('2e place, Prime du Roi')
    expect(prizesLine([prize({ place: 1 })])).toBe('1re place')
    expect(prizeDetail(prize({ kind: 'king', place: null, shares: 3 }))).toBe('Ta part, 1 sur 3')
    expect(prizeFor(prize({ kind: 'king', place: null, shares: 3 }))).toBe('Prime du Roi, 1 sur 3')
    expect(prizeFor(prize({ kind: 'king', place: null }))).toBe('Prime du Roi')
  })

  it('suit l’étape du joueur primé', () => {
    expect(prizeStep([prize({})], false)).toBe('form')
    expect(prizeStep([prize({})], true)).toBe('waiting')
    expect(prizeStep([prize({ sent_at: 'x' }), prize({})], true)).toBe('sent')
    expect(prizeStep([prize({ sent_at: 'x', received_at: 'y' })], true)).toBe('done')
  })

  it('vérifie le numéro et compose les libellés', () => {
    expect(isMobileNumber('6 99 00 00 01')).toBe(true)
    expect(isMobileNumber('599000001')).toBe(false)
    expect(cleanNumber('+237')).toBe('237')
    expect(namesLabel(['Awa', 'Bello', 'Chantal'])).toBe('Awa, Bello et Chantal')
    expect(namesLabel(['Awa'])).toBe('Awa')
    expect(podiumGap(31, 28)).toBe('À 3 points du podium')
    expect(podiumGap(31, 30)).toBe('À 1 point du podium')
  })
})

describe('envoi', () => {
  it('date l’envoi', () => {
    expect(sentLine('2027-02-01T10:00:00Z')).toBe('Envoyé le 1er février')
    expect(sentLine('2027-02-03T10:00:00Z')).toBe('Envoyé le 3 février')
  })
})
