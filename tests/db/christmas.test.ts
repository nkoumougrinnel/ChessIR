/**
 * Tournois de Noël : lancement, matchs par journée, partie décisive hors classement et hors note.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

let adminU: TestUser
let players: TestUser[]
let tournamentId: string
let weekId: string
const pid = new Map<string, string>()
const P = (i: number) => pid.get(players[i].id)!

async function participant(i: number) {
  const { data } = await service.from('participants').select('rating, christmas_event, christmas_seed').eq('id', P(i)).single()
  return data!
}
async function points(i: number) {
  const { data } = await service.from('standings').select('points, played').eq('participant_id', P(i)).single()
  return data!
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Noël', { admin: true })
  players = await Promise.all(Array.from({ length: 8 }, (_, i) => createUser(`Noel ${i}`)))
  tournamentId = (await rpc(adminU.client, 'create_tournament', { p_name: 'Test Noël', p_bye_points: 1 })) as string
  for (const u of players) pid.set(u.id, (await rpc(adminU.client, 'add_participant', { p_tournament: tournamentId, p_profile: u.id })) as string)
  await rpc(adminU.client, 'start_tournament', { p_tournament: tournamentId })
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers([adminU, ...players])
})

describe('Tournois de Noël', () => {
  it('lancement : qualification enregistrée, semaine de Noël, phase « christmas »', async () => {
    weekId = (await rpc(adminU.client, 'start_christmas', {
      p_tournament: tournamentId,
      p_start_date: '2031-12-22',
      p_kings: [P(0), P(1), P(2), P(3)],
      p_princes: [P(4), P(5)],
      p_challengers: [P(6), P(7)],
    })) as string
    expect(await participant(0)).toMatchObject({ christmas_event: 'kings', christmas_seed: 1 })
    expect(await participant(5)).toMatchObject({ christmas_event: 'princes', christmas_seed: 2 })
    expect(await participant(7)).toMatchObject({ christmas_event: 'challengers', christmas_seed: 2 })
    const { data: t } = await service.from('tournaments').select('phase').eq('id', tournamentId).single()
    expect(t!.phase).toBe('christmas')
    const { data: w } = await service.from('weeks').select('kind').eq('id', weekId).single()
    expect(w!.kind).toBe('christmas')
  })

  it('journée 1 : quarts aller + tour des Challengers ; mauvaise compétition refusée', async () => {
    await rpc(adminU.client, 'add_christmas_matches', {
      p_week: weekId,
      p_round: 1,
      p_matches: [
        { white: P(0), black: P(3), event: 'kings', stage: 'qf', leg: 1, tie_key: 'K-QF1' },
        { white: P(1), black: P(2), event: 'kings', stage: 'qf', leg: 1, tie_key: 'K-QF2' },
        { white: P(6), black: P(7), event: 'challengers', stage: 'swiss' },
      ],
    })
    await expect(
      rpc(adminU.client, 'add_christmas_matches', {
        p_week: weekId,
        p_round: 2,
        p_matches: [{ white: P(0), black: P(4), event: 'kings', stage: 'qf', leg: 2, tie_key: 'X' }],
      }),
    ).rejects.toThrow(/qualifiés/)
    const { data: r } = await service.from('rounds').select('number, play_date').eq('week_id', weekId)
    expect(r).toEqual([{ number: 1, play_date: '2031-12-22' }])
  })

  it('un seul match par jour et par joueur (hors partie décisive)', async () => {
    await expect(
      rpc(adminU.client, 'add_christmas_matches', {
        p_week: weekId,
        p_round: 1,
        p_matches: [{ white: P(0), black: P(1), event: 'kings', stage: 'qf', leg: 1, tie_key: 'K-QFx' }],
      }),
    ).rejects.toThrow(/un match par journée/)
  })

  it('partie décisive : jouée le même jour, sans point au classement ni effet sur la note', async () => {
    const { data: qf } = await service.from('matches').select('id').eq('tie_key', 'K-QF1').single()
    await rpc(adminU.client, 'admin_resolve_match', { p_match: qf!.id, p_action: 'set', p_result: 'white_win', p_comment: 'test' })
    const before = { rating: (await participant(0)).rating, pts: (await points(0)).points }
    expect(before.pts).toBe(3)

    await rpc(adminU.client, 'add_christmas_matches', {
      p_week: weekId,
      p_round: 1,
      p_matches: [{ white: P(3), black: P(0), event: 'kings', stage: 'tiebreak', tie_key: 'K-QF1' }],
    })
    const { data: tb } = await service.from('matches').select('id').eq('tie_key', 'K-QF1').eq('stage', 'tiebreak').single()
    await rpc(adminU.client, 'admin_resolve_match', { p_match: tb!.id, p_action: 'set', p_result: 'white_win', p_comment: 'blitz' })
    expect((await participant(0)).rating).toBe(before.rating)
    expect(await points(0)).toMatchObject({ points: 3, played: 1 })
  })

  it('couronnes : phase « crowns », porteur sur plusieurs défis le même jour, Choc entre compétitions', async () => {
    await rpc(adminU.client, 'start_crowns', { p_tournament: tournamentId })
    const { data: t } = await service.from('tournaments').select('phase').eq('id', tournamentId).single()
    expect(t!.phase).toBe('crowns')
    await rpc(adminU.client, 'add_christmas_matches', {
      p_week: weekId,
      p_round: 8,
      p_matches: [
        { white: P(2), black: P(0), event: 'kings', stage: 'challenge', tie_key: 'K-CH1' },
        { white: P(3), black: P(0), event: 'kings', stage: 'challenge', tie_key: 'K-CH2' },
      ],
    })
    await expect(
      rpc(adminU.client, 'add_christmas_matches', { p_week: weekId, p_round: 11, p_matches: [{ white: P(0), black: P(1), event: 'clash', stage: 'clash', tie_key: 'CLASH' }] }),
    ).rejects.toThrow(/compétitions différentes/)
    await rpc(adminU.client, 'add_christmas_matches', { p_week: weekId, p_round: 11, p_matches: [{ white: P(4), black: P(0), event: 'clash', stage: 'clash', tie_key: 'CLASH' }] })
    const { data: r } = await service.from('rounds').select('play_date').eq('week_id', weekId).eq('number', 11).single()
    expect(r!.play_date).toBe('2032-01-01')
  })

  it('badges : les anciens désactivés ne sont plus attribués, les nouveaux oui', async () => {
    await expect(rpc(adminU.client, 'admin_award', { p_participant: P(1), p_code: 'beat_leader', p_week: weekId, p_note: 'x' })).rejects.toThrow(/déjà attribuée/)
    await rpc(adminU.client, 'admin_award', { p_participant: P(1), p_code: 'regicide', p_week: weekId, p_note: 'x' })
    const { data } = await service.from('player_achievements').select('id').eq('participant_id', P(1))
    expect(data!.length).toBeGreaterThan(0)
  })
})
