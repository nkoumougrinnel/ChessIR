/**
 * Suivre un match depuis sa fiche : prévenu au début de la partie (défi accepté)
 * et au résultat (validé ou non joué). Chacun ne voit que ses suivis.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

let adminU: TestUser
let white: TestUser
let black: TestUser
let fan: TestUser
let other: TestUser
let match: string
const users = () => [adminU, white, black, fan, other]

const notes = async (u: TestUser) =>
  (await service.from('notifications').select('type, title, body, link').eq('profile_id', u.id).order('created_at')).data ?? []

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Suivi', { admin: true })
  ;[white, black, fan, other] = await Promise.all(['Blanc Suivi', 'Noir Suivi', 'Spectateur', 'Autre'].map((n) => createUser(n)))
  const t = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier suivi', p_bye_points: 3 })) as string
  const parts = await service
    .from('participants')
    .insert([white, black].map((u) => ({ tournament_id: t, profile_id: u.id, status: 'active' })))
    .select('id, profile_id')
  const pid = (u: TestUser) => parts.data!.find((p) => p.profile_id === u.id)!.id
  const week = (await service.from('weeks').insert({ tournament_id: t, number: 1, start_date: '2027-01-03', status: 'active', kind: 'swiss' }).select('id').single()).data!
  const round = (await service.from('rounds').insert({ week_id: week.id, number: 1, play_date: '2027-01-03' }).select('id').single()).data!
  match = (await service.from('matches').insert({ tournament_id: t, round_id: round.id, white_id: pid(white), black_id: pid(black) }).select('id').single()).data!.id
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

describe('suivre un match', () => {
  it('chacun ne voit que ses suivis, et ne peut pas écrire directement', async () => {
    await rpc(fan.client, 'set_match_watch', { p_match: match, p_on: true })
    await rpc(fan.client, 'set_match_watch', { p_match: match, p_on: true }) // deux fois : sans erreur
    expect((await fan.client.from('match_watches').select('profile_id')).data).toEqual([{ profile_id: fan.id }])
    expect((await other.client.from('match_watches').select('profile_id')).data).toEqual([])
    await other.client.from('match_watches').insert({ match_id: match, profile_id: other.id })
    expect((await service.from('match_watches').select('profile_id').eq('match_id', match)).data?.length).toBe(1)
  })

  it('prévient au début de la partie', async () => {
    await service.from('match_challenges').insert({ match_id: match, challenger_id: (await service.from('matches').select('white_id').eq('id', match).single()).data!.white_id, expires_at: new Date(Date.now() + 300_000).toISOString() })
    await service.from('match_challenges').update({ accepted_at: new Date().toISOString() }).eq('match_id', match)
    const n = await notes(fan)
    expect(n).toEqual([{ type: 'live', title: 'Blanc Suivi contre Noir Suivi', body: 'La partie commence sur Chess.com.', link: `/matchs/${match}` }])
    expect(await notes(other)).toEqual([])
  })

  it('donne le résultat, puis arrête le suivi', async () => {
    await service.from('matches').update({ status: 'validated', result: 'black_win', validated_at: new Date().toISOString() }).eq('id', match)
    const n = await notes(fan)
    expect(n.at(-1)).toMatchObject({ type: 'result_confirmed', body: 'Noir Suivi a gagné.' })
    expect((await service.from('match_watches').select('profile_id').eq('match_id', match)).data).toEqual([])
    await expect(rpc(fan.client, 'set_match_watch', { p_match: match, p_on: true })).rejects.toThrow(/déjà fini/)
  })
})
