import { describe, expect, it } from 'vitest'
import { featuresFrom } from '../src/lib/features'

describe('fonctions', () => {
  it('allumées par défaut, éteintes seulement par « off »', () => {
    expect(featuresFrom({})).toEqual({ tokens: true, shop: true, bets: true, joker: true })
    expect(featuresFrom({ shop_enabled: 'off', joker_enabled: 'on', tokens_enabled: null })).toEqual({ tokens: true, shop: false, bets: true, joker: true })
  })
})
