/**
 * Saison de janvier : le joueur s'inscrit lui-même (join_season), avec son numéro
 * WhatsApp rangé à part (player_contacts) et visible seulement par son adversaire
 * pendant leur match (opponent_phone).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anonClient, createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

let adminU: TestUser
let decA: TestUser // actif en décembre : joue tout de suite
let decB: TestUser // actif en décembre
let decS: TestUser // suspendu en décembre : repasse par la validation
let newbie: TestUser // nouveau joueur
let noChess: TestUser // sans pseudo Chess.com
let december: string
let january: string
const users = () => [adminU, decA, decB, decS, newbie, noChess]

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Saison', { admin: true })
  ;[decA, decB, decS, newbie, noChess] = await Promise.all(['Ancien A', 'Ancien B', 'Suspendu', 'Nouveau', 'Sans Pseudo'].map((n) => createUser(n)))
  await service.from('profiles').update({ chesscom_username: null }).eq('id', noChess.id)

  // DECEMBER : trois joueurs, l'un suspendu à la fin, puis terminé.
  december = (await rpc(adminU.client, 'create_tournament', { p_name: 'Décembre test', p_bye_points: 1 })) as string
  const part = new Map<string, string>()
  for (const u of [decA, decB, decS]) part.set(u.id, (await rpc(adminU.client, 'add_participant', { p_tournament: december, p_profile: u.id })) as string)
  await rpc(adminU.client, 'start_tournament', { p_tournament: december })
  await rpc(adminU.client, 'set_participant_status', { p_participant: part.get(decS.id), p_status: 'suspended' })
  await rpc(adminU.client, 'finish_tournament', { p_tournament: december })

  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier test', p_bye_points: 3 })) as string
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

describe('numéro WhatsApp', () => {
  it('enregistre le numéro au format international', async () => {
    expect(await rpc(decA.client, 'set_my_phone', { p_phone: '6 77 12 34 56' })).toBe('+237677123456')
    expect(await rpc(decB.client, 'set_my_phone', { p_phone: '+237 699 00 11 22' })).toBe('+237699001122')
    expect(await rpc(decS.client, 'set_my_phone', { p_phone: '0033 6 12 34 56 78' })).toBe('+33612345678')
    expect(await rpc(newbie.client, 'set_my_phone', { p_phone: '655-44-33-22' })).toBe('+237655443322')
  })

  it('refuse un numéro incomplet ou fantaisiste', async () => {
    await expect(rpc(decA.client, 'set_my_phone', { p_phone: '12345' })).rejects.toThrow(/invalide/)
    await expect(rpc(decA.client, 'set_my_phone', { p_phone: '+237 77 12 34' })).rejects.toThrow(/invalide/)
    await expect(rpc(decA.client, 'set_my_phone', { p_phone: '2 22 33 44 55' })).rejects.toThrow(/invalide/)
  })

  it('un joueur ne lit que son propre numéro ; un visiteur ne lit rien', async () => {
    const { data: mine } = await decA.client.from('player_contacts').select('profile_id, phone')
    expect(mine).toEqual([{ profile_id: decA.id, phone: '+237677123456' }])
    const { data: anon } = await anonClient().from('player_contacts').select('phone')
    expect(anon ?? []).toEqual([])
    await expect(rpc(anonClient(), 'opponent_phone', { p_match: '00000000-0000-0000-0000-000000000000' })).rejects.toThrow()
    // L'organisateur lit tout.
    const { data: all } = await adminU.client.from('player_contacts').select('profile_id')
    expect(all!.length).toBeGreaterThanOrEqual(4)
  })

  it('personne ne peut écrire directement dans player_contacts', async () => {
    const { error } = await decA.client.from('player_contacts').update({ phone: '+237600000000' }).eq('profile_id', decB.id)
    expect(error).not.toBeNull()
    const { data } = await service.from('player_contacts').select('phone').eq('profile_id', decB.id).single()
    expect(data!.phone).toBe('+237699001122')
  })
})

describe('participer à la saison', () => {
  it('rien avant l’ouverture des inscriptions, que seul l’organisateur décide', async () => {
    await expect(rpc(decA.client, 'join_season', { p_tournament: january })).rejects.toThrow(/pas ouvertes/)
    await expect(rpc(decA.client, 'set_registration_open', { p_tournament: january, p_open: true })).rejects.toThrow(/administrateur/)
    await rpc(adminU.client, 'set_registration_open', { p_tournament: january, p_open: true })
  })

  it('numéro et pseudo Chess.com obligatoires', async () => {
    await expect(rpc(noChess.client, 'join_season', { p_tournament: january })).rejects.toThrow(/Chess\.com/)
    await service.from('profiles').update({ chesscom_username: 'sans_pseudo' }).eq('id', noChess.id)
    await expect(rpc(noChess.client, 'join_season', { p_tournament: january })).rejects.toThrow(/WhatsApp/)
  })

  it('joueur de décembre : actif tout de suite ; l’appeler deux fois ne crée rien de plus', async () => {
    expect(await rpc(decA.client, 'join_season', { p_tournament: january })).toBe('active')
    expect(await rpc(decA.client, 'join_season', { p_tournament: january })).toBe('active')
    expect(await rpc(decB.client, 'join_season', { p_tournament: january })).toBe('active')
    const { count } = await service.from('participants').select('*', { count: 'exact', head: true }).eq('tournament_id', january).eq('profile_id', decA.id)
    expect(count).toBe(1)
    const [s] = (await rpc(decA.client, 'my_season', { p_tournament: january })) as Array<Record<string, unknown>>
    expect(s).toMatchObject({ registration_open: true, status: 'active', has_phone: true, is_returning: true })
    expect(s.previous_rank).toBe(1) // seuls les joueurs restés actifs comptent
  })

  it('nouveau joueur ou suspendu en décembre : en attente de validation', async () => {
    expect(await rpc(newbie.client, 'join_season', { p_tournament: january })).toBe('pending')
    expect(await rpc(decS.client, 'join_season', { p_tournament: january })).toBe('pending')
    const [s] = (await rpc(newbie.client, 'my_season', { p_tournament: january })) as Array<Record<string, unknown>>
    expect(s).toMatchObject({ status: 'pending', is_returning: false, previous_rank: null })
  })

  it('un joueur en attente n’est ni au classement ni au tirage', async () => {
    const { data: rows } = await adminU.client.from('standings').select('profile_id').eq('tournament_id', january)
    expect(rows!.map((r) => r.profile_id).sort()).toEqual([decA.id, decB.id].sort())
    await rpc(adminU.client, 'start_tournament', { p_tournament: january })
    const { data: parts } = await service.from('participants').select('id, profile_id').eq('tournament_id', january)
    const pidOf = (u: TestUser) => parts!.find((p) => p.profile_id === u.id)!.id
    const round = (pairs: Array<[string, string]>, n: number) => ({ round: n, bye: null, pairings: pairs.map(([w, b]) => ({ white: w, black: b })) })
    const withPending = { rounds: [1, 2, 3].map((n) => round([[pidOf(decA), pidOf(newbie)]], n)) }
    await expect(rpc(adminU.client, 'publish_week', { p_tournament: january, p_start_date: '2030-02-03', p_draw: withPending })).rejects.toThrow(/invalide/)
  })
})

describe('le numéro de l’adversaire', () => {
  let matchId: string
  let weekId: string

  beforeAll(async () => {
    const { data: parts } = await service.from('participants').select('id, profile_id').eq('tournament_id', january).eq('status', 'active')
    const a = parts!.find((p) => p.profile_id === decA.id)!.id
    const b = parts!.find((p) => p.profile_id === decB.id)!.id
    const draw = { rounds: [1, 2, 3].map((n) => ({ round: n, bye: null, pairings: [n % 2 ? { white: a, black: b } : { white: b, black: a }] })) }
    weekId = (await rpc(adminU.client, 'publish_week', { p_tournament: january, p_start_date: '2030-02-03', p_draw: draw })) as string
    const { data: m } = await service.from('matches').select('id, rounds!inner(week_id, number)').eq('rounds.week_id', weekId).eq('rounds.number', 1).single()
    matchId = m!.id
  })

  it('chaque joueur du match lit le numéro de l’autre, pendant le match', async () => {
    expect(await rpc(decA.client, 'opponent_phone', { p_match: matchId })).toBe('+237699001122')
    expect(await rpc(decB.client, 'opponent_phone', { p_match: matchId })).toBe('+237677123456')
  })

  it('un joueur qui ne joue pas ce match ne lit rien', async () => {
    expect(await rpc(newbie.client, 'opponent_phone', { p_match: matchId })).toBeNull()
    expect(await rpc(adminU.client, 'opponent_phone', { p_match: matchId })).toBeNull()
  })

  it('plus rien une fois le match terminé, ni une fois la semaine close', async () => {
    await rpc(adminU.client, 'admin_resolve_match', { p_match: matchId, p_action: 'set', p_result: 'white_win', p_comment: 'Test' })
    expect(await rpc(decA.client, 'opponent_phone', { p_match: matchId })).toBeNull()
    const { data: m2 } = await service.from('matches').select('id, rounds!inner(week_id, number)').eq('rounds.week_id', weekId).eq('rounds.number', 2).single()
    expect(await rpc(decA.client, 'opponent_phone', { p_match: m2!.id })).toBe('+237699001122')
    await rpc(adminU.client, 'close_week', { p_week: weekId })
    expect(await rpc(decA.client, 'opponent_phone', { p_match: m2!.id })).toBeNull()
  })
})
