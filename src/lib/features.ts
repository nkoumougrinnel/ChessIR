/** Les fonctions que l'organisateur allume ou éteint pour tous (réglages *_enabled, 'off' pour éteindre). */
export const FEATURE_KEYS = {
  tokens: 'tokens_enabled',
  shop: 'shop_enabled',
  bets: 'bets_enabled',
  joker: 'joker_enabled',
} as const
export type Feature = keyof typeof FEATURE_KEYS
export type FeatureKey = (typeof FEATURE_KEYS)[Feature]
export type Features = Record<Feature, boolean>

export const ALL_ON: Features = { tokens: true, shop: true, bets: true, joker: true }

/** Une fonction est allumée tant que son réglage ne vaut pas 'off'. */
export function featuresFrom(settings: Record<string, string | null>): Features {
  const on = (f: Feature) => settings[FEATURE_KEYS[f]] !== 'off'
  return { tokens: on('tokens'), shop: on('shop'), bets: on('bets'), joker: on('joker') }
}
