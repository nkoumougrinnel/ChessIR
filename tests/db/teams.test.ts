/**
 * Phase 2 (équipes) : enregistrement des équipes, nom par le capitaine, cotisation,
 * publication d'une semaine « équipes » vérifiée côté serveur.
 * 8 joueurs → 4 équipes de 2 (la règle « même rang, équipes différentes » ne dépend pas de la taille).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

let adminU: TestUser
let players: TestUser[]
let tournamentId: string
const pid = new Map<string, string>()
const P = (i: number) => pid.get(players[i].id)!

// Équipe k (0..3) = joueurs 2k (rang 1, capitaine) et 2k+1 (rang 2).
const teamsPayload = () =>
  [0, 1, 2, 3].map((k) => ({ number: k + 1, name: `Équipe ${k + 1}`, members: [{ id: P(2 * k), rank: 1 }, { id: P(2 * k + 1), rank: 2 }] }))

// Journées : (T1,T4),(T2,T3) · (T1,T3),(T4,T2) · (T1,T2),(T3,T4) — même rang à chaque fois.
const days: Array<Array<[number, number]>> = [[[0, 3], [1, 2]], [[0, 2], [3, 1]], [[0, 1], [2, 3]]]
const teamDraw = () => ({
  kind: 'teams',
  rounds: days.map((day, d) => ({
    round: d + 1,
    bye: null,
    pairings: day.flatMap(([h, a]) => [0, 1].map((r) => ({ white: P(2 * h + r), black: P(2 * a + r) }))),
  })),
})

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Équipes', { admin: true })
  players = await Promise.all(Array.from({ length: 8 }, (_, i) => createUser(`Equipier ${i}`)))
  tournamentId = (await rpc(adminU.client, 'create_tournament', { p_name: 'Test équipes', p_bye_points: 1 })) as string
  for (const u of players) pid.set(u.id, (await rpc(adminU.client, 'add_participant', { p_tournament: tournamentId, p_profile: u.id })) as string)
  await rpc(adminU.client, 'start_tournament', { p_tournament: tournamentId })
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers([adminU, ...players])
})

describe('équipes', () => {
  it("on ne peut pas passer en phase équipes sans équipes", async () => {
    await expect(rpc(adminU.client, 'set_tournament_phase', { p_tournament: tournamentId, p_phase: 'teams' })).rejects.toThrow(/Formez/)
  })

  it("seul l'admin enregistre les équipes ; tout le monde doit être placé", async () => {
    await expect(rpc(players[0].client, 'save_teams', { p_tournament: tournamentId, p_teams: teamsPayload() })).rejects.toThrow()
    const incomplete = teamsPayload().slice(0, 3)
    await expect(rpc(adminU.client, 'save_teams', { p_tournament: tournamentId, p_teams: incomplete })).rejects.toThrow(/Chaque participant/)
    await rpc(adminU.client, 'save_teams', { p_tournament: tournamentId, p_teams: teamsPayload() })
    const { data } = await service.from('participants').select('id, team_id, team_rank').eq('tournament_id', tournamentId)
    expect(data!.every((p) => p.team_id && p.team_rank)).toBe(true)
  })

  it('le capitaine renomme son équipe, pas un autre joueur', async () => {
    const { data: me } = await service.from('participants').select('team_id').eq('id', P(0)).single()
    await rpc(players[0].client, 'rename_team', { p_team: me!.team_id, p_name: 'Les Fous du Roi' })
    await expect(rpc(players[1].client, 'rename_team', { p_team: me!.team_id, p_name: 'Hack' })).rejects.toThrow(/capitaine/)
    await expect(rpc(players[2].client, 'rename_team', { p_team: me!.team_id, p_name: 'Hack' })).rejects.toThrow(/capitaine/)
    const { data: t } = await service.from('teams').select('name').eq('id', me!.team_id).single()
    expect(t!.name).toBe('Les Fous du Roi')
    // Nom déjà pris par une autre équipe.
    const { data: other } = await service.from('participants').select('team_id').eq('id', P(2)).single()
    await expect(rpc(adminU.client, 'rename_team', { p_team: other!.team_id, p_name: 'les fous du roi' })).rejects.toThrow(/déjà pris/)
  })

  it('cotisation : seul l’admin la coche', async () => {
    await expect(rpc(players[0].client, 'set_fee_paid', { p_participant: P(0), p_paid: true })).rejects.toThrow()
    await rpc(adminU.client, 'set_fee_paid', { p_participant: P(0), p_paid: true })
    const { data } = await service.from('participants').select('fee_paid').eq('id', P(0)).single()
    expect(data!.fee_paid).toBe(true)
  })

  it('semaine « équipes » refusée tant que le tournoi n’est pas en phase équipes', async () => {
    await expect(
      rpc(adminU.client, 'publish_week', { p_tournament: tournamentId, p_start_date: '2031-04-07', p_draw: teamDraw() }),
    ).rejects.toThrow(/phase des équipes/)
  })

  it('refus : deux coéquipiers, ou deux rangs différents', async () => {
    await rpc(adminU.client, 'set_tournament_phase', { p_tournament: tournamentId, p_phase: 'teams' })
    const teammates = teamDraw()
    teammates.rounds[0].pairings[0] = { white: P(0), black: P(1) }
    teammates.rounds[0].pairings[1] = { white: P(6), black: P(7) }
    await expect(
      rpc(adminU.client, 'publish_week', { p_tournament: tournamentId, p_start_date: '2031-04-07', p_draw: teammates }),
    ).rejects.toThrow(/même rang, équipes différentes/)
    const ranks = teamDraw()
    ranks.rounds[0].pairings[0] = { white: P(0), black: P(7) } // rang 1 contre rang 2
    ranks.rounds[0].pairings[1] = { white: P(1), black: P(6) }
    await expect(
      rpc(adminU.client, 'publish_week', { p_tournament: tournamentId, p_start_date: '2031-04-07', p_draw: ranks }),
    ).rejects.toThrow(/même rang/)
  })

  it('semaine « équipes » valide : publiée, marquée comme telle, équipes ensuite figées', async () => {
    const weekId = await rpc(adminU.client, 'publish_week', { p_tournament: tournamentId, p_start_date: '2031-04-07', p_draw: teamDraw() })
    const { data: w } = await service.from('weeks').select('kind').eq('id', weekId).single()
    expect(w!.kind).toBe('teams')
    const { count } = await service.from('matches').select('id', { count: 'exact', head: true }).eq('tournament_id', tournamentId)
    expect(count).toBe(12)
    await expect(rpc(adminU.client, 'save_teams', { p_tournament: tournamentId, p_teams: teamsPayload() })).rejects.toThrow(/ne peuvent plus/)
  })
})
