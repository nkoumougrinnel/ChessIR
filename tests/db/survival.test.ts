/**
 * La Survie : cœurs calculés à partir des matchs validés (défaite, nulle, exploit, plafond,
 * élimination, correction), notes figées au tirage, exempt, joueurs éliminés exclus.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

let adminU: TestUser
let players: TestUser[]
let tournamentId: string
let weekId: string
const pid = new Map<string, string>()
const P = (i: number) => pid.get(players[i].id)!

async function table() {
  const { data } = await adminU.client.rpc('survival_table', { p_tournament: tournamentId })
  return new Map((data as Array<{ participant_id: string; hearts: number; eliminated_round: number | null; exploits: number; wins: number }>).map((r) => [r.participant_id, r]))
}
async function round(n: number, date: string, pairs: Array<[number, number]>, bye?: number) {
  await rpc(adminU.client, 'add_christmas_round', {
    p_week: weekId,
    p_round: n,
    p_play_date: date,
    p_matches: pairs.map(([w, b]) => ({ white: P(w), black: P(b), event: 'survival', stage: 'survival' })),
    p_bye: bye === undefined ? null : P(bye),
  })
  const { data } = await service.from('matches').select('id, white_id, black_id, rounds!inner(number, week_id)').eq('rounds.week_id', weekId).eq('rounds.number', n)
  return (w: number, b: number) => data!.find((m) => m.white_id === P(w) && m.black_id === P(b))!.id
}
const set = (match: string, result: 'white_win' | 'black_win' | 'draw') =>
  rpc(adminU.client, 'admin_resolve_match', { p_match: match, p_action: 'set', p_result: result, p_comment: 'test' })

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Survie', { admin: true })
  players = await Promise.all(Array.from({ length: 5 }, (_, i) => createUser(`Survie ${i}`)))
  tournamentId = (await rpc(adminU.client, 'create_tournament', { p_name: 'Test Survie', p_bye_points: 1 })) as string
  for (const u of players) pid.set(u.id, (await rpc(adminU.client, 'add_participant', { p_tournament: tournamentId, p_profile: u.id })) as string)
  await rpc(adminU.client, 'start_tournament', { p_tournament: tournamentId })
  // Notes : P0 1400, P1 1000, P2 1000, P3 600, P4 600
  for (const [i, r] of [[0, 1400], [1, 1000], [2, 1000], [3, 600], [4, 600]] as const) await service.from('participants').update({ rating: r }).eq('id', P(i))
  weekId = (await rpc(adminU.client, 'start_survival', { p_tournament: tournamentId, p_start_date: '2031-12-22' })) as string
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers([adminU, ...players])
})

describe('la Survie', () => {
  it('3 cœurs au départ ; défaite −1, nulle rien ; notes figées au tirage ; exempt enregistré', async () => {
    const m = await round(1, '2031-12-22', [[1, 3], [2, 4]], 0)
    const { data: mm } = await service.from('matches').select('white_rating_at_draw, black_rating_at_draw').eq('id', m(1, 3)).single()
    expect(mm).toEqual({ white_rating_at_draw: 1000, black_rating_at_draw: 600 })
    await set(m(1, 3), 'white_win') // P3 perd
    await set(m(2, 4), 'draw')
    const t = await table()
    expect(t.get(P(3))!.hearts).toBe(2)
    expect(t.get(P(1))!.hearts).toBe(3)
    expect(t.get(P(4))!.hearts).toBe(3)
    expect(t.get(P(0))!.hearts).toBe(3) // exempt : aucun cœur perdu
    const { data: bye } = await service.from('byes').select('participant_id').eq('participant_id', P(0))
    expect(bye).toHaveLength(1)
    // Notification de tirage personnelle : adversaire, couleur, lien direct vers le match.
    const { data: n1 } = await service.from('notifications').select('body, link').eq('profile_id', players[3].id).like('title', 'La Survie · tour 1')
    expect(n1).toEqual([{ body: 'Contre Survie 1, avec les Noirs. ⚡ Exploit possible : gagne et récupère un cœur.', link: `/matchs/${m(1, 3)}` }])
    const { data: n1b } = await service.from('notifications').select('body').eq('profile_id', players[1].id).like('title', 'La Survie · tour 1')
    expect(n1b).toEqual([{ body: 'Contre Survie 3, avec les Blancs.' }]) // pas d'exploit pour le mieux noté
  })

  it('exploit (battre un joueur noté 300+ au-dessus, au tirage) : +1 cœur, plafond 3, notification', async () => {
    const m = await round(2, '2031-12-22', [[3, 0], [4, 1]], 2)
    const { data: n2 } = await service.from('notifications').select('body').eq('profile_id', players[3].id).like('title', 'La Survie · tour 2')
    expect(n2![0].body).toMatch(/Contre Survie 0, avec les Blancs\. ⚡ Exploit possible/)
    await set(m(3, 0), 'white_win') // P3 (600) bat P0 (1400) : exploit, 2 → 3
    await set(m(4, 1), 'white_win') // P4 (600) bat P1 (1000) : exploit, mais déjà 3 cœurs
    const t = await table()
    expect(t.get(P(3))).toMatchObject({ hearts: 3, exploits: 1 })
    expect(t.get(P(4))).toMatchObject({ hearts: 3, exploits: 1 })
    expect(t.get(P(0))!.hearts).toBe(2)
    const { data: notes } = await service.from('notifications').select('title, profile_id').like('title', '%Cœur récupéré%')
    expect(notes!.map((n) => n.profile_id)).toEqual([players[3].id]) // P4 était déjà au plafond
  })

  it('élimination à 0 cœur ; un joueur éliminé ne peut plus être tiré', async () => {
    // P1 : 2 cœurs (perdu au tour 2). Deux défaites de plus → éliminé au tour 4.
    let m = await round(3, '2031-12-23', [[2, 1], [0, 4]], 3)
    await set(m(2, 1), 'white_win')
    await set(m(0, 4), 'draw')
    m = await round(4, '2031-12-23', [[2, 1], [3, 0]], 4)
    await set(m(2, 1), 'white_win')
    await set(m(3, 0), 'draw')
    const t = await table()
    expect(t.get(P(1))).toMatchObject({ hearts: 0, eliminated_round: 4 })
    const { data: alerts } = await service.from('notifications').select('title').eq('profile_id', players[1].id).eq('type', 'standings_updated').order('created_at')
    expect(alerts!.map((a) => a.title)).toEqual(['⚠️ Plus qu’un cœur'.replace('’', "'"), '💔 Éliminé de la Survie'])
    await expect(round(5, '2031-12-24', [[1, 2]])).rejects.toThrow(/éliminé/)
  })

  it('correction d’un résultat : les cœurs et l’élimination sont recalculés', async () => {
    const { data } = await service.from('matches').select('id, rounds!inner(number, week_id)').eq('rounds.week_id', weekId).eq('rounds.number', 4).eq('white_id', P(2)).single()
    await set(data!.id, 'draw') // P1 n'a plus perdu au tour 4
    const t = await table()
    expect(t.get(P(1))).toMatchObject({ hearts: 1, eliminated_round: null })
  })
})
