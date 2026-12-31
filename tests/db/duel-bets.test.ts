/**
 * Miser sur un duel : cote fixe d'après les notes, mise débitée tout de suite,
 * gain plafonné, nulle remboursée, fermeture au direct, joueurs exclus.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString()
const dateOf = (ms: number) => iso(ms).slice(0, 10)
function next(dow: number) {
  const d = new Date(Date.now() + 2 * DAY)
  while (d.getUTCDay() !== dow) d.setTime(d.getTime() + DAY)
  return dateOf(d.getTime())
}
const wednesday = next(3)
const sunday = dateOf(Date.parse(wednesday) - 3 * DAY)

let adminU: TestUser, bettor: TestUser, rich: TestUser
const s: Record<number, TestUser> = {}
let january: string
let duel: string
const users = () => [adminU, bettor, rich, ...Object.values(s)]

const balance = (u: TestUser) => rpc(u.client, 'my_tokens', {}) as Promise<number>
const give = (u: TestUser, amount: number) => service.from('token_moves').insert({ profile_id: u.id, amount, reason: 'win', label: 'Test' })
const setResult = (result: string | null, status = 'validated') =>
  service.from('matches').update({ status, result, declared_result: result ?? undefined, validated_at: iso(Date.now()) }).eq('id', duel)

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Mises', { admin: true })
  ;[bettor, rich] = await Promise.all(['Parieur', 'Parieur Riche'].map((n) => createUser(n)))
  for (const place of [8, 10]) s[place] = await createUser(`Mise ${place}`)
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier mises', p_bye_points: 3 })) as string
  await service.from('participants').insert([
    { tournament_id: january, profile_id: s[10].id, status: 'active', rating: 474 },
    { tournament_id: january, profile_id: s[8].id, status: 'active', rating: 239 },
  ])
  await service.from('shadows').insert([8, 10].map((place) => ({ tournament_id: january, place, profile_id: s[place].id })))
  await service.from('weeks').insert({ tournament_id: january, number: 1, start_date: sunday })
  const ticket = (await service.from('tickets').insert({ tournament_id: january, play_date: wednesday, kind: 'inter_low', profile_id: s[10].id, wins: 3, played: 3, choose_until: iso(Date.now() + DAY) }).select('id').single()).data!.id
  await rpc(s[10].client, 'choose_ticket', { p_ticket: ticket, p_place: 8 })
  duel = (await service.from('tickets').select('match_id').eq('id', ticket).single()).data!.match_id
  await give(bettor, 14)
  await give(rich, 50)
})

afterAll(async () => {
  await resetTournaments()
  await service.from('app_settings').delete().eq('key', 'bets_enabled')
  await deleteUsers(users())
})

describe('mises sur un duel', () => {
  it('donne les cotes d’après les notes et refuse les joueurs du duel', async () => {
    const info = (await rpc(bettor.client, 'duel_bet_info', { p_match: duel })) as Record<string, unknown>
    expect([info.white_odds, info.black_odds, info.open, info.is_player, info.balance]).toEqual([1.3, 4.9, true, false, 14])
    await expect(rpc(s[10].client, 'place_bet', { p_match: duel, p_pick: 'white', p_stake: 1 })).rejects.toThrow(/Tu joues ce duel/)
  })

  it('débite la mise, la laisse modifier, et refuse plus que le solde', async () => {
    await rpc(bettor.client, 'place_bet', { p_match: duel, p_pick: 'white', p_stake: 3 })
    expect(await balance(bettor)).toBe(11)
    await rpc(bettor.client, 'place_bet', { p_match: duel, p_pick: 'black', p_stake: 5 })
    expect(await balance(bettor)).toBe(9)
    await expect(rpc(bettor.client, 'place_bet', { p_match: duel, p_pick: 'black', p_stake: 15 })).rejects.toThrow(/pas assez/)
    const labels = (await service.from('token_moves').select('amount, label').eq('profile_id', bettor.id).eq('reason', 'bet').order('id')).data!
    expect(labels).toEqual([{ amount: -3, label: 'Mise sur Mise 10' }, { amount: -2, label: 'Mise modifiée, sur Mise 8' }])
  })

  it('ferme les mises quand l’organisateur coupe, puis au direct', async () => {
    await service.from('app_settings').upsert({ key: 'bets_enabled', value: 'off' })
    await expect(rpc(rich.client, 'place_bet', { p_match: duel, p_pick: 'white', p_stake: 1 })).rejects.toThrow(/fermées/)
    await service.from('app_settings').upsert({ key: 'bets_enabled', value: 'on' })
    await rpc(rich.client, 'place_bet', { p_match: duel, p_pick: 'black', p_stake: 40 })
    const white = (await service.from('matches').select('white_id').eq('id', duel).single()).data!.white_id
    await service.from('match_challenges').insert({ match_id: duel, challenger_id: white, expires_at: iso(Date.now() + DAY), accepted_at: iso(Date.now()) })
    await expect(rpc(bettor.client, 'place_bet', { p_match: duel, p_pick: 'white', p_stake: 1 })).rejects.toThrow(/fermées/)
  })

  it('paie mise × cote, plafonné à 100, puis corrige si le résultat change', async () => {
    await setResult('black_win')
    expect(await balance(bettor)).toBe(9 + 24)
    expect(await balance(rich)).toBe(10 + 100)
    const bet = (await service.from('duel_bets').select('payout, settled_at').eq('profile_id', bettor.id).single()).data!
    expect(bet.payout).toBe(24)
    const note = (await service.from('notifications').select('title, link').eq('profile_id', bettor.id).eq('type', 'bet')).data!
    expect(note).toEqual([{ title: 'Mise gagnée', link: `/duels/${duel}` }])
    await setResult('draw')
    expect(await balance(bettor)).toBe(9 + 5)
    expect(await balance(rich)).toBe(10 + 40)
  })

  it('ne montre à chacun que ses mises', async () => {
    const rows = (await bettor.client.from('duel_bets').select('profile_id')).data!
    expect(rows.map((r) => r.profile_id)).toEqual([bettor.id])
  })
})
