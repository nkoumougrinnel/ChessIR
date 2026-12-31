/**
 * Semaine des équipes (lot 4) : composition vérifiée par le serveur, 5 soirs créés,
 * deux parties par échiquier comptées comme un seul match au général, pas de duel.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const PLAYERS = 14 // 12 Ombres + 2 Éveillés : quatre équipes de 2, deux de 3.
const START = '2027-01-17'
let adminU: TestUser
let players: TestUser[]
let t: string
const part: string[] = []
const users = () => [adminU, ...players]

/** Équipe n : Ombre n, Ombre n + 6 ; les Éveillés (13e, 14e) vont aux équipes 6 et 5. */
function teams(swap = false) {
  return Array.from({ length: 6 }, (_, i) => {
    const n = i + 1
    const members = [part[n - 1], part[n + 5]]
    if (n === 6) members.push(part[12])
    if (n === 5) members.push(part[13])
    if (swap && n === 1) members.reverse()
    return { number: n, members }
  })
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Équipes', { admin: true })
  players = await Promise.all(Array.from({ length: PLAYERS }, (_, i) => createUser(`Joueur Équipe ${i + 1}`)))
  t = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier équipes', p_bye_points: 3 })) as string
  // Notes décroissantes : l'ordre des échiquiers suit l'ordre de création.
  const { data } = await service
    .from('participants')
    .insert(players.map((u, i) => ({ tournament_id: t, profile_id: u.id, status: 'active', initial_elo: 1500 - i * 20, rating: 1500 - i * 20 })))
    .select('id, profile_id')
  for (const u of players) part.push(data!.find((r) => r.profile_id === u.id)!.id)
  await service.from('shadows').insert(players.slice(0, 12).map((u, i) => ({ tournament_id: t, place: i + 1, profile_id: u.id })))
  await rpc(adminU.client, 'start_tournament', { p_tournament: t })
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

describe('publier la semaine des équipes', () => {
  it('refuse un joueur, des échiquiers dans le désordre, une Ombre mal placée', async () => {
    await expect(rpc(players[0].client, 'publish_team_week', { p_tournament: t, p_start_date: START, p_teams: teams() })).rejects.toThrow()
    await expect(rpc(adminU.client, 'publish_team_week', { p_tournament: t, p_start_date: START, p_teams: teams(true) })).rejects.toThrow(/meilleure note/)
    const wrong = teams()
    ;[wrong[0].members[1], wrong[1].members[1]] = [wrong[1].members[1], wrong[0].members[1]]
    await expect(rpc(adminU.client, 'publish_team_week', { p_tournament: t, p_start_date: START, p_teams: wrong })).rejects.toThrow(/Ombre/)
  })

  it('crée 5 soirs, deux parties par échiquier, et une exemption par échiquier vide', async () => {
    await rpc(adminU.client, 'publish_team_week', { p_tournament: t, p_start_date: START, p_teams: teams() })
    const { data: week } = await service.from('weeks').select('id, kind').eq('tournament_id', t).single()
    expect(week!.kind).toBe('teams')
    const { data: rounds } = await service.from('rounds').select('id, number, play_date').eq('week_id', week!.id).order('number')
    expect(rounds!.map((r) => r.play_date)).toEqual(['2027-01-17', '2027-01-19', '2027-01-20', '2027-01-22', '2027-01-23'])
    // Dimanche : 1-6 (2 contre 3), 2-5 (2 contre 3), 3-4 (2 contre 2) : 6 échiquiers joués, 2 vides.
    const { data: sunday } = await service.from('matches').select('white_id, black_id, leg, tie_key, stage').eq('round_id', rounds![0].id)
    expect(sunday).toHaveLength(12)
    expect(sunday!.every((m) => m.stage === 'team')).toBe(true)
    const { data: byes } = await service.from('byes').select('participant_id, points').eq('round_id', rounds![0].id)
    expect(byes!.map((b) => b.participant_id).sort()).toEqual([part[12], part[13]].sort())
    expect(byes!.every((b) => b.points === 3)).toBe(true)
    // Échiquier 1 de 1-6 : l'Ombre 1 a les Blancs, puis les Noirs.
    const board1 = sunday!.filter((m) => m.tie_key === 'n1-1v6-b1').sort((a, b) => a.leg - b.leg)
    expect(board1.map((m) => m.white_id)).toEqual([part[0], part[5]])
    const { data: ranks } = await service.from('participants').select('id, team_rank').in('id', [part[5], part[11], part[12]])
    expect(Object.fromEntries(ranks!.map((r) => [r.id, r.team_rank]))).toEqual({ [part[5]]: 1, [part[11]]: 2, [part[12]]: 3 })
  })

  it('compte les deux parties comme un match au général', async () => {
    const { data: legs } = await service.from('matches').select('id, leg, white_id').eq('tie_key', 'n1-1v6-b1').order('leg')
    // L'Ombre 1 gagne la 1re (Blancs), nulle à la 2de : 1,5 sur 2, donc 3 points.
    await service.from('matches').update({ status: 'validated', result: 'white_win', validated_at: new Date().toISOString() }).eq('id', legs![0].id)
    let { data: st } = await service.from('standings').select('participant_id, points, played').in('participant_id', [part[0], part[5]])
    expect(st!.every((r) => r.played === 0)).toBe(true)
    await service.from('matches').update({ status: 'validated', result: 'draw', validated_at: new Date().toISOString() }).eq('id', legs![1].id)
    ;({ data: st } = await service.from('standings').select('participant_id, points, played, wins').in('participant_id', [part[0], part[5]]))
    expect(st!.find((r) => r.participant_id === part[0])).toMatchObject({ points: 3, played: 1, wins: 1 })
    expect(st!.find((r) => r.participant_id === part[5])).toMatchObject({ points: 0, played: 1 })
  })

  it('à 1 – 1, crée la 3e partie (Blancs au moins bien noté), qui décide', async () => {
    const key = 'n1-2v5-b1' // Ombre 2 (1480) contre Ombre 5 (1420)
    const legs = (await service.from('matches').select('id, leg, white_id').eq('tie_key', key).order('leg')).data!
    const now = new Date().toISOString()
    await service.from('matches').update({ status: 'validated', result: 'white_win', validated_at: now }).eq('id', legs[0].id)
    await service.from('matches').update({ status: 'validated', result: 'white_win', validated_at: now }).eq('id', legs[1].id)
    let third = (await service.from('matches').select('id, white_id, black_id, status').eq('tie_key', key).eq('leg', 3)).data!
    expect(third).toHaveLength(1)
    expect(third[0].white_id).toBe(part[4])
    // Une correction qui défait le 1 – 1 retire la 3e partie pas jouée.
    await service.from('matches').update({ status: 'scheduled', result: null, validated_at: null }).eq('id', legs[1].id)
    expect((await service.from('matches').select('id').eq('tie_key', key).eq('leg', 3)).data).toHaveLength(0)
    await service.from('matches').update({ status: 'validated', result: 'white_win', validated_at: now }).eq('id', legs[1].id)
    third = (await service.from('matches').select('id, white_id, black_id, status').eq('tie_key', key).eq('leg', 3)).data!
    let st = (await service.from('standings').select('participant_id, points, played').in('participant_id', [part[1], part[4]])).data!
    expect(st.every((r) => r.played === 0)).toBe(true)
    // L'Ombre 5 gagne la 3e avec les Blancs : 3 points pour elle, 0 pour l'Ombre 2.
    await service.from('matches').update({ status: 'validated', result: 'white_win', validated_at: now }).eq('id', third[0].id)
    st = (await service.from('standings').select('participant_id, points, played, wins').in('participant_id', [part[1], part[4]])).data!
    expect(st.find((r) => r.participant_id === part[4])).toMatchObject({ points: 3, played: 1, wins: 1 })
    expect(st.find((r) => r.participant_id === part[1])).toMatchObject({ points: 0, played: 1 })
  })

  it('prévient une fois les deux équipes quand la rencontre est finie', async () => {
    const link = '/rencontres/1/2'
    const count = async () => (await service.from('notifications').select('id, title').eq('link', link)).data!
    expect(await count()).toHaveLength(0)
    // Échiquier 2 (pair) : l'équipe 2 a les Noirs à la 1re partie, les Blancs à la 2de, et gagne les deux.
    const legs = (await service.from('matches').select('id, leg').eq('tie_key', 'n1-2v5-b2').order('leg')).data!
    const now = new Date().toISOString()
    await service.from('matches').update({ status: 'validated', result: 'black_win', validated_at: now }).eq('id', legs[0].id)
    expect(await count()).toHaveLength(0)
    await service.from('matches').update({ status: 'validated', result: 'white_win', validated_at: now }).eq('id', legs[1].id)
    // Échiquier 1 : 1 – 2 après la 3e ; échiquier 2 : 2 – 0 ; échiquier 3 vide : 1 – 1.
    const sent = await count()
    expect(sent).toHaveLength(5)
    expect(sent[0].title).toMatch(/ 4 – 3 /)
    // Une correction validée de nouveau ne prévient pas une seconde fois.
    await service.from('matches').update({ result: 'draw' }).eq('id', legs[1].id)
    expect(await count()).toHaveLength(5)
  })

  it('refuse un ticket de duel pendant la semaine', async () => {
    const { error } = await service.from('tickets').insert({
      tournament_id: t, play_date: '2027-01-20', kind: 'inter_low', profile_id: players[10].id, wins: 2, played: 2, choose_until: '2027-01-20T11:00:00Z',
    })
    expect(error?.message).toMatch(/semaine des équipes/)
  })

  it('ne publie pas deux fois', async () => {
    await expect(rpc(adminU.client, 'publish_team_week', { p_tournament: t, p_start_date: '2027-01-24', p_teams: teams() })).rejects.toThrow()
  })
})
