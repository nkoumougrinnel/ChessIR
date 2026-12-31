import { describe, expect, it } from 'vitest'
import { formatPhone, normalizePhone, whatsappLink } from '../src/features/participation/phone'
import { seasonStep, type SeasonState } from '../src/features/participation/steps'

describe('numéro WhatsApp (même règle que normalize_phone en base)', () => {
  it('accepte la saisie camerounaise et l’enregistre au format international', () => {
    expect(normalizePhone('6 77 12 34 56')).toBe('+237677123456')
    expect(normalizePhone('677-12-34-56')).toBe('+237677123456')
    expect(normalizePhone('237677123456')).toBe('+237677123456')
    expect(normalizePhone('00237 677 12 34 56')).toBe('+237677123456')
    expect(normalizePhone('+237 6 77 12 34 56')).toBe('+237677123456')
  })

  it('accepte un numéro étranger complet', () => {
    expect(normalizePhone('+33 6 12 34 56 78')).toBe('+33612345678')
    expect(normalizePhone('0033612345678')).toBe('+33612345678')
  })

  it('refuse un numéro incomplet ou fantaisiste', () => {
    for (const bad of ['', '12345', '77 12 34 56', '2 22 33 44 55', '+237 77 12 34', '+2376771234567', 'abc']) {
      expect(normalizePhone(bad)).toBeNull()
    }
  })

  it('s’affiche lisiblement et ouvre WhatsApp', () => {
    expect(formatPhone('+237677123456')).toBe('6 77 12 34 56')
    expect(formatPhone('+33612345678')).toBe('+33612345678')
    expect(whatsappLink('+237677123456')).toBe('https://wa.me/237677123456')
  })
})

describe('écran d’inscription à montrer', () => {
  const base: SeasonState = { registrationOpen: true, status: null, hasPhone: true, isReturning: false, beforeFirstDraw: true, isKing: false, seenNews: false, seenWelcome: false }
  const step = (patch: Partial<SeasonState>) => seasonStep({ ...base, ...patch })

  it('rien tant que les inscriptions ne sont pas ouvertes', () => {
    expect(step({ registrationOpen: false })).toBe('none')
    expect(step({ registrationOpen: false, isReturning: true, hasPhone: false })).toBe('none')
  })

  it('le Roi ne s’inscrit pas : il ne joue pas le classement', () => {
    expect(step({ isKing: true, isReturning: true })).toBe('none')
  })

  it('joueur de décembre : nouveautés, puis numéro s’il manque, puis la question', () => {
    expect(step({ isReturning: true, hasPhone: false })).toBe('news')
    expect(step({ isReturning: true, hasPhone: false, seenNews: true })).toBe('phone')
    expect(step({ isReturning: true, seenNews: true })).toBe('join')
  })

  it('nouveau joueur : numéro s’il manque, puis la question, qui revient tant qu’il n’a pas participé', () => {
    expect(step({ hasPhone: false })).toBe('phone')
    expect(step({})).toBe('join')
    expect(step({ seenNews: true, seenWelcome: true })).toBe('join')
  })

  it('après la participation', () => {
    expect(step({ status: 'active' })).toBe('welcome')
    expect(step({ status: 'active', seenWelcome: true })).toBe('none')
    // Décembre terminé, ou la saison déjà lancée : pas d'écran d'accueil.
    expect(step({ status: 'active', beforeFirstDraw: false })).toBe('none')
    expect(step({ status: 'pending', seenWelcome: true })).toBe('pending')
    expect(step({ status: 'suspended' })).toBe('none')
  })
})
