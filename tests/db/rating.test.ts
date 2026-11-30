/**
 * Note Chess IR : valeur de départ et mise à jour Elo (K = 32) à la validation.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

let adminU: TestUser
let a: TestUser, b: TestUser, c: TestUser, d: TestUser
let tournamentId: string
const pid = new Map<string, string>()
let matchAB: string
let matchCD: string

async function ratingOf(u: TestUser) {
  const { data } = await service.from('participants').select('rating, rating_games').eq('id', pid.get(u.id)!).single()
  return data!
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Note', { admin: true })
  ;[a, b, c, d] = await Promise.all(['Note A', 'Note B', 'Note C', 'Note D'].map((x) => createUser(x)))
  // A : cotes Chess.com (meilleure 1100, actuelle 900) → moyenne 1000.
  await service.from('chesscom_profiles').upsert({
    profile_id: a.id,
    username: 'note_a',
    status: 'verified',
    ratings: { rapid: { best: 1100, current: 900, win: 0, loss: 0, draw: 0 } },
  })
  // B : seulement la cote actuelle (1000).
  await service.from('chesscom_profiles').upsert({
    profile_id: b.id,
    username: 'note_b',
    status: 'verified',
    ratings: { rapid: { best: null, current: 1000, win: 0, loss: 0, draw: 0 } },
  })
  // C : pas de Chess.com, Elo déclaré 1200. D : rien → 400.
  await service.from('profiles').update({ declared_elo: 1200 }).eq('id', c.id)
  await service.from('profiles').update({ declared_elo: null }).eq('id', d.id)

  tournamentId = (await rpc(adminU.client, 'create_tournament', { p_name: 'Test note', p_bye_points: 1 })) as string
  for (const u of [a, b, c, d]) pid.set(u.id, (await rpc(adminU.client, 'add_participant', { p_tournament: tournamentId, p_profile: u.id })) as string)
  await rpc(adminU.client, 'start_tournament', { p_tournament: tournamentId })
  const [pa, pb, pc, pd] = [a, b, c, d].map((u) => pid.get(u.id)!)
  const rounds = [
    { round: 1, pairings: [{ white: pa, black: pb }, { white: pc, black: pd }], bye: null },
    { round: 2, pairings: [{ white: pa, black: pc }, { white: pb, black: pd }], bye: null },
    { round: 3, pairings: [{ white: pa, black: pd }, { white: pb, black: pc }], bye: null },
  ]
  const weekId = await rpc(adminU.client, 'publish_week', { p_tournament: tournamentId, p_start_date: '2031-03-03', p_draw: { rounds } })
  const { data: ms } = await service.from('matches').select('id, white_id, black_id, rounds!inner(week_id)').eq('rounds.week_id', weekId)
  matchAB = ms!.find((m) => m.white_id === pa && m.black_id === pb)!.id
  matchCD = ms!.find((m) => m.white_id === pc && m.black_id === pd)!.id
})

afterAll(async () => {
  await resetTournaments()
  await service.from('chesscom_profiles').delete().in('profile_id', [a.id, b.id])
  await deleteUsers([adminU, a, b, c, d])
})

describe('note Chess IR', () => {
  it('note de départ : moyenne meilleure/actuelle, sinon actuelle, sinon Elo déclaré, sinon 400', async () => {
    expect((await ratingOf(a)).rating).toBe(1000)
    expect((await ratingOf(b)).rating).toBe(1000)
    expect((await ratingOf(c)).rating).toBe(1200)
    expect((await ratingOf(d)).rating).toBe(400)
  })

  it('victoire validée entre deux joueurs à 1000 : +16 / -16', async () => {
    await rpc(a.client, 'declare_result', { p_match: matchAB, p_result: 'white_win' })
    expect((await ratingOf(a)).rating).toBe(1000) // en attente : pas encore de changement
    await rpc(b.client, 'respond_result', { p_match: matchAB, p_accept: true, p_comment: null })
    expect(await ratingOf(a)).toEqual({ rating: 1016, rating_games: 1 })
    expect(await ratingOf(b)).toEqual({ rating: 984, rating_games: 1 })
  })

  it("l'outsider qui gagne prend plus de points", async () => {
    // D (400) bat C (1200) avec les Noirs.
    await rpc(adminU.client, 'admin_resolve_match', { p_match: matchCD, p_action: 'set', p_result: 'black_win', p_comment: 'test' })
    const rc = await ratingOf(c)
    const rd = await ratingOf(d)
    expect(rd.rating - 400).toBe(32)
    expect(1200 - rc.rating).toBe(32)
  })

  it("correction par l'admin : l'effet précédent est retiré avant le nouveau calcul", async () => {
    await rpc(adminU.client, 'admin_resolve_match', { p_match: matchAB, p_action: 'set', p_result: 'draw', p_comment: 'correction' })
    expect(await ratingOf(a)).toEqual({ rating: 1000, rating_games: 1 })
    expect(await ratingOf(b)).toEqual({ rating: 1000, rating_games: 1 })
    // Remise « à jouer » : plus aucun effet.
    await rpc(adminU.client, 'admin_resolve_match', { p_match: matchAB, p_action: 'reset', p_result: null, p_comment: 'remise' })
    expect(await ratingOf(a)).toEqual({ rating: 1000, rating_games: 0 })
  })

  it('la note apparaît dans le classement', async () => {
    const { data } = await a.client.from('standings').select('display_name, rating').eq('tournament_id', tournamentId)
    expect(data!.every((r) => typeof r.rating === 'number')).toBe(true)
  })
})
