import { describe, expect, it } from 'vitest'
import { pageMotion } from '../src/components/pageMotion'

describe('le mouvement entre écrans', () => {
  it('glisse en ouvrant, à l’envers en revenant', () => {
    expect(pageMotion('/', '/matchs/1', false)).toBe('animate-page-in')
    expect(pageMotion('/matchs/1', '/', true)).toBe('animate-page-back')
  })
  it('fond entre onglets', () => {
    expect(pageMotion('/', '/classement', false)).toBe('animate-tab')
    expect(pageMotion('/profil', '/ombres', true)).toBe('animate-tab')
  })
  it('ne bouge pas au premier écran ni chez l’organisateur', () => {
    expect(pageMotion(null, '/', false)).toBe('')
    expect(pageMotion('/', '/organiser/saison', false)).toBe('')
    expect(pageMotion('/profil', '/profil', false)).toBe('')
  })
})
