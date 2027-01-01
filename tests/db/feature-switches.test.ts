/**
 * Fonctions (01/01) : éteindre les jetons, la boutique ou le joker les bloque côté serveur ;
 * seul l'organisateur change les réglages ; le solde de chacun est gardé.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
const today = new Date().toISOString().slice(0, 10)
/** Une semaine commence un dimanche : le dimanche d'au moins 3 jours avant. */
function sundayBefore(days: number) {
  const d = new Date(Date.now() - days * DAY)
  while (d.getUTCDay() !== 0) d.setTime(d.getTime() - DAY)
  return d.toISOString().slice(0, 10)
}
const start = sundayBefore(3)
const KEYS = ['tokens_enabled', 'shop_enabled', 'joker_enabled'] as const

let adminU: TestUser, a: TestUser, b: TestUser
let t: string
let round: string
let previousStart: string | null = null
const part = new Map<string, string>()

const set = (key: string, value: string) => rpc(adminU.client, 'set_app_setting', { p_key: key, p_value: value })
async function decide() {
  const id = (await service.from('matches').insert({ tournament_id: t, round_id: round, white_id: part.get(a.id), black_id: part.get(b.id) }).select('id').single()).data!.id
  await rpc(adminU.client, 'admin_resolve_match', { p_match: id, p_action: 'set', p_result: 'white_win', p_comment: 'Test' })
  return (await service.from('token_moves').select('amount').eq('match_id', id)).data!.length
}

beforeAll(async () => {
  await resetTournaments()
  previousStart = (await service.from('app_settings').select('value').eq('key', 'tokens_start').maybeSingle()).data?.value ?? null
  await service.from('app_settings').upsert({ key: 'tokens_start', value: start })
  adminU = await createUser('Admin Fonctions', { admin: true })
  ;[a, b] = await Promise.all(['Fonctions A', 'Fonctions B'].map((n) => createUser(n)))
  t = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier fonctions', p_bye_points: 3 })) as string
  const { data } = await service.from('participants').insert([a, b].map((u) => ({ tournament_id: t, profile_id: u.id, status: 'active', rating: 1500 }))).select('id, profile_id')
  for (const row of data!) part.set(row.profile_id, row.id)
  const week = (await service.from('weeks').insert({ tournament_id: t, number: 1, start_date: start }).select('id').single()).data!.id
  round = (await service.from('rounds').insert({ week_id: week, number: 1, play_date: today }).select('id').single()).data!.id
  await service.from('token_moves').insert({ profile_id: a.id, amount: 50, reason: 'win', label: 'Test' })
})

afterAll(async () => {
  for (const k of KEYS) await service.from('app_settings').delete().eq('key', k)
  await resetTournaments()
  if (previousStart) await service.from('app_settings').upsert({ key: 'tokens_start', value: previousStart })
  await deleteUsers([adminU, a, b])
})

describe('les fonctions', () => {
  it('seul l’organisateur les change', async () => {
    await expect(rpc(a.client, 'set_app_setting', { p_key: 'shop_enabled', p_value: 'off' })).rejects.toThrow()
    await expect(rpc(adminU.client, 'set_app_setting', { p_key: 'inconnu', p_value: 'off' })).rejects.toThrow()
  })

  it('jetons éteints : plus aucun jeton gagné, le solde est gardé', async () => {
    expect(await decide()).toBeGreaterThan(0)
    await set('tokens_enabled', 'off')
    expect(await decide()).toBe(0)
    expect(await rpc(a.client, 'feature_on', { p_key: 'tokens_enabled' })).toBe(false)
    const { data } = await service.from('token_moves').select('amount').eq('profile_id', a.id)
    expect(data!.reduce((s, r) => s + r.amount, 0)).toBeGreaterThanOrEqual(50)
    await set('tokens_enabled', 'on')
  })

  it('boutique éteinte : plus d’achat ; joker éteint : ni achat ni report', async () => {
    await set('shop_enabled', 'off')
    await expect(rpc(a.client, 'buy_item', { p_item: 'joker' })).rejects.toThrow(/boutique est fermée/)
    await set('shop_enabled', 'on')
    await set('joker_enabled', 'off')
    await expect(rpc(a.client, 'buy_item', { p_item: 'joker' })).rejects.toThrow(/joker de report est éteint/)
    const m = (await service.from('matches').select('id').eq('tournament_id', t).limit(1).single()).data!.id
    await expect(rpc(a.client, 'use_joker', { p_match: m })).rejects.toThrow(/joker de report est éteint/)
    await set('joker_enabled', 'on')
    await rpc(a.client, 'buy_item', { p_item: 'joker' })
  })
})
