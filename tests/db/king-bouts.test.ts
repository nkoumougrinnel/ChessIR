/**
 * Le Roi descend (lot 5) : les 12 combats créés par l'organisateur, de la 12e à la 1re,
 * quatre par soir ; hors classement et hors note ; retarder ; lancer et prévenir.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const PLAYERS = 18
let adminU: TestUser
let king: TestUser
let players: TestUser[]
let t: string
const part: string[] = []
const users = () => [adminU, king, ...players]

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Roi', { admin: true })
  king = await createUser('Le Roi Test')
  players = await Promise.all(Array.from({ length: PLAYERS }, (_, i) => createUser(`Joueur Roi ${i + 1}`)))
  t = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier Roi', p_bye_points: 3 })) as string
  const { data } = await service
    .from('participants')
    .insert(players.map((u, i) => ({ tournament_id: t, profile_id: u.id, status: 'active', initial_elo: 1500 - i * 20, rating: 1500 - i * 20 })))
    .select('id, profile_id')
  for (const u of players) part.push(data!.find((r) => r.profile_id === u.id)!.id)
  await service.from('shadows').insert([
    { tournament_id: t, place: 0, profile_id: king.id },
    ...players.slice(0, 12).map((u, i) => ({ tournament_id: t, place: i + 1, profile_id: u.id })),
  ])
  await service.from('tournaments').update({ timezone: 'Africa/Douala' }).eq('id', t)
  await rpc(adminU.client, 'start_tournament', { p_tournament: t })
  const teams = Array.from({ length: 6 }, (_, i) => ({ number: i + 1, members: [i, i + 6, i + 12].map((k) => part[k]) }))
  await rpc(adminU.client, 'publish_team_week', { p_tournament: t, p_start_date: '2027-01-17', p_teams: teams })
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

async function bouts() {
  const { data } = await service.from('king_bouts').select('match_id, place, starts_at, launched_at').eq('tournament_id', t).order('place', { ascending: false })
  return data!
}

describe('le Roi descend', () => {
  it('l’organisateur crée les 12 combats, de la 12e à la 1re, quatre par soir', async () => {
    await expect(rpc(players[0].client, 'prepare_king_bouts', { p_tournament: t })).rejects.toThrow()
    expect(await rpc(adminU.client, 'prepare_king_bouts', { p_tournament: t })).toBe(12)
    await expect(rpc(adminU.client, 'prepare_king_bouts', { p_tournament: t })).rejects.toThrow(/déjà prêts/)
    const b = await bouts()
    // Douala est à UTC+1 : 22 h = 21 h UTC.
    expect(b.find((x) => x.place === 12)!.starts_at).toBe('2027-01-29T21:00:00+00:00')
    expect(b.find((x) => x.place === 9)!.starts_at).toBe('2027-01-29T21:45:00+00:00')
    expect(b.find((x) => x.place === 8)!.starts_at).toBe('2027-01-30T21:00:00+00:00')
    expect(b.find((x) => x.place === 1)!.starts_at).toBe('2027-01-31T21:45:00+00:00')
    const { data: kp } = await service.from('participants').select('id, status').eq('tournament_id', t).eq('profile_id', king.id).single()
    expect(kp!.status).toBe('king')
    const { data: m } = await service.from('matches').select('white_id, black_id, stage').eq('id', b[0].match_id).single()
    expect(m).toEqual({ white_id: part[11], black_id: kp!.id, stage: 'king' })
  })

  it('ne compte ni pour le classement ni pour la note, et le Roi reste hors classement', async () => {
    const b = await bouts()
    const before = (await service.from('participants').select('rating').eq('id', part[11]).single()).data!.rating
    await service.from('matches').update({ status: 'validated', result: 'white_win', validated_at: new Date().toISOString() }).eq('id', b[0].match_id)
    expect((await service.from('participants').select('rating').eq('id', part[11]).single()).data!.rating).toBe(before)
    const { data: rows } = await service.from('standings').select('profile_id, points').eq('tournament_id', t)
    expect(rows!.find((r) => r.profile_id === king.id)).toBeUndefined()
    expect(rows!.find((r) => r.profile_id === players[11].id)!.points).toBe(0)
  })

  it('retarder décale ce combat et les suivants du même soir', async () => {
    await rpc(adminU.client, 'delay_king_bouts', { p_match: (await bouts()).find((x) => x.place === 11)!.match_id })
    const b = await bouts()
    expect(b.find((x) => x.place === 12)!.starts_at).toBe('2027-01-29T21:00:00+00:00')
    expect(b.find((x) => x.place === 11)!.starts_at).toBe('2027-01-29T21:25:00+00:00')
    expect(b.find((x) => x.place === 9)!.starts_at).toBe('2027-01-29T21:55:00+00:00')
    expect(b.find((x) => x.place === 8)!.starts_at).toBe('2027-01-30T21:00:00+00:00')
  })

  it('lancer prévient l’Ombre, le Roi et ceux qui l’ont demandé', async () => {
    await players[15].client.from('king_watchers').insert({ tournament_id: t, profile_id: players[15].id })
    const match = (await bouts()).find((x) => x.place === 11)!.match_id
    await expect(rpc(players[0].client, 'launch_king_bout', { p_match: match })).rejects.toThrow()
    await rpc(adminU.client, 'launch_king_bout', { p_match: match })
    await expect(rpc(adminU.client, 'launch_king_bout', { p_match: match })).rejects.toThrow(/déjà lancé/)
    for (const u of [players[10], king, players[15]]) {
      const { data } = await service.from('notifications').select('title').eq('profile_id', u.id).order('created_at', { ascending: false }).limit(1)
      expect(data![0].title).toMatch(/Roi/)
    }
  })
})
