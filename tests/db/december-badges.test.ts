/**
 * Badges de décembre calculés en base : Tueur de géant, Invaincu, Nerfs d'acier,
 * Point décisif, Collectionneur.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

let adminU: TestUser
let players: TestUser[]
let tournamentId: string
const pid = new Map<string, string>()
const P = (i: number) => pid.get(players[i].id)!

async function codes(i: number) {
  const { data } = await service.from('player_achievements').select('achievements(code)').eq('participant_id', P(i))
  return (data ?? []).map((r) => (r as unknown as { achievements: { code: string } }).achievements.code)
}
async function resolve(id: string, result: 'white_win' | 'black_win' | 'draw') {
  await rpc(adminU.client, 'admin_resolve_match', { p_match: id, p_action: 'set', p_result: result, p_comment: 'test' })
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Badges', { admin: true })
  players = await Promise.all(Array.from({ length: 10 }, (_, i) => createUser(`Badge ${i}`)))
  tournamentId = (await rpc(adminU.client, 'create_tournament', { p_name: 'Test badges', p_bye_points: 1 })) as string
  for (const u of players) pid.set(u.id, (await rpc(adminU.client, 'add_participant', { p_tournament: tournamentId, p_profile: u.id })) as string)
  await rpc(adminU.client, 'start_tournament', { p_tournament: tournamentId })
  // Tournoi de décembre 2026 : notes fixées pour les tests.
  await service.from('tournaments').update({ started_at: '2026-11-30T08:00:00Z' }).eq('id', tournamentId)
  for (let i = 0; i < 10; i++) await service.from('participants').update({ rating: 1500 - i * 100 }).eq('id', P(i))
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers([adminU, ...players])
})

describe('badges de décembre', () => {
  it('Tueur de géant et Invaincu sur une semaine de qualifications', async () => {
    const pairs = [
      [[9, 0], [1, 2], [3, 4], [5, 6], [7, 8]],
      [[9, 1], [0, 3], [2, 4], [5, 7], [6, 8]],
      [[9, 2], [0, 4], [1, 3], [5, 8], [6, 7]],
    ]
    const draw = {
      rounds: pairs.map((r, i) => ({ round: i + 1, pairings: r.map(([w, b]) => ({ white: P(w), black: P(b) })), bye: null })),
    }
    await rpc(adminU.client, 'publish_week', { p_tournament: tournamentId, p_start_date: '2031-03-03', p_draw: draw })
    const { data: ms } = await service.from('matches').select('id').eq('tournament_id', tournamentId).eq('white_id', P(9))
    await resolve(ms![0].id, 'white_win') // 600 contre 1500 : géant terrassé
    await resolve(ms![1].id, 'draw')
    await resolve(ms![2].id, 'draw')
    const c = await codes(9)
    expect(c).toEqual(expect.arrayContaining(['giant_slayer', 'unbeaten_week']))
    expect(await codes(0)).not.toContain('giant_slayer')
  })

  it("Collectionneur dès la 5e récompense de décembre", async () => {
    for (const code of ['golden_ticket', 'regicide', 'held_the_king']) {
      await rpc(adminU.client, 'admin_award', { p_participant: P(9), p_code: code, p_week: null, p_note: 'test' })
    }
    expect(await codes(9)).toContain('collector')
  })
})
