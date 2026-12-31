/**
 * Le Roi et les 12 Ombres : proposition depuis décembre, publication par
 * l'organisateur, une place par joueur, le Roi hors classement et hors tirage.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anonClient, createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const PLAYERS = 15
let adminU: TestUser
let p: TestUser[] // p[i] finit i+1e en décembre
let january: string
const places = (ids: Array<string | null>) => ({ p_tournament: january, p_places: ids })
const ids = (...idx: number[]) => idx.map((i) => p[i].id)

async function shadowRows() {
  const { data } = await service.from('shadows').select('place, profile_id, since').eq('tournament_id', january).order('place')
  return data!
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Ombres', { admin: true })
  p = await Promise.all(Array.from({ length: PLAYERS }, (_, i) => createUser(`Ombre ${i}`)))
  await service.from('player_contacts').insert(p.map((u, i) => ({ profile_id: u.id, phone: `+2376900000${String(i).padStart(2, '0')}` })))

  // Décembre : tous à 0 point, départagés par la note (p0 la plus haute).
  const december = (await rpc(adminU.client, 'create_tournament', { p_name: 'Décembre ombres', p_bye_points: 1 })) as string
  for (const [i, u] of p.entries()) {
    const id = (await rpc(adminU.client, 'add_participant', { p_tournament: december, p_profile: u.id })) as string
    await service.from('participants').update({ rating: 2000 - i }).eq('id', id)
  }
  await rpc(adminU.client, 'start_tournament', { p_tournament: december })
  await rpc(adminU.client, 'finish_tournament', { p_tournament: december })

  // Janvier : tous s'inscrivent sauf p5 (absent) et p14.
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier ombres', p_bye_points: 3 })) as string
  await rpc(adminU.client, 'set_registration_open', { p_tournament: january, p_open: true })
  for (const [i, u] of p.entries()) if (i !== 5 && i !== 14) await rpc(u.client, 'join_season', { p_tournament: january })
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers([adminU, ...p])
})

describe('les 12 Ombres', () => {
  it('propose le 1er de décembre en Roi, puis les 12 suivants inscrits', async () => {
    const rows = (await rpc(adminU.client, 'propose_shadows', { p_tournament: january })) as Array<{ place: number; profile_id: string }>
    expect(rows.map((r) => r.place)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    // p5 ne s'est pas inscrit : p6 prend la 5e place, et ainsi de suite.
    expect(rows.map((r) => r.profile_id)).toEqual(ids(0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13))
    await expect(rpc(p[1].client, 'propose_shadows', { p_tournament: january })).rejects.toThrow(/administrateur/)
  })

  it('seul l’organisateur publie, 13 places, un joueur par place', async () => {
    const proposal = ids(0, 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13)
    await expect(rpc(p[1].client, 'set_shadows', places(proposal))).rejects.toThrow(/administrateur/)
    await expect(rpc(adminU.client, 'set_shadows', places(proposal.slice(0, 12)))).rejects.toThrow(/13 places/)
    await expect(rpc(adminU.client, 'set_shadows', places([...proposal.slice(0, 12), p[1].id]))).rejects.toThrow(/une seule place/)
    await rpc(adminU.client, 'set_shadows', places(proposal))
    expect((await shadowRows()).map((r) => r.profile_id)).toEqual(proposal)
  })

  it('la base refuse aussi un doublon écrit directement', async () => {
    const { error } = await service.from('shadows').insert({ tournament_id: january, place: 12, profile_id: p[1].id })
    expect(error).not.toBeNull()
  })

  it('les joueurs connectés voient les Ombres, un visiteur rien, et personne ne les écrit', async () => {
    const { data } = await p[9].client.from('shadows').select('place').eq('tournament_id', january)
    expect(data).toHaveLength(13)
    const { data: anon } = await anonClient().from('shadows').select('place')
    expect(anon ?? []).toEqual([])
    const { error } = await p[9].client.from('shadows').update({ profile_id: p[9].id }).eq('tournament_id', january).eq('place', 1)
    expect(error).not.toBeNull()
  })

  it('une correction garde la date « depuis » des titulaires inchangés', async () => {
    const before = await shadowRows()
    await new Promise((r) => setTimeout(r, 20))
    // On échange les places 1 et 2, et la 12e devient vide.
    await rpc(adminU.client, 'set_shadows', places([...ids(0, 2, 1, 3, 4, 6, 7, 8, 9, 10, 11, 12), null]))
    const after = await shadowRows()
    expect(after).toHaveLength(12)
    expect(after[1].profile_id).toBe(p[2].id)
    expect(after[1].since).not.toBe(before[1].since)
    expect(after[3].since).toBe(before[3].since)
  })
})

describe('le Roi', () => {
  it('ne joue ni le classement ni le tirage', async () => {
    const { data: part } = await service.from('participants').select('status').eq('tournament_id', january).eq('profile_id', p[0].id).single()
    expect(part!.status).toBe('suspended')
    const { data: rows } = await adminU.client.from('standings').select('profile_id').eq('tournament_id', january)
    expect(rows!.map((r) => r.profile_id)).not.toContain(p[0].id)
    expect(rows!.map((r) => r.profile_id)).toContain(p[1].id)
  })

  it('ne peut pas s’inscrire à la saison', async () => {
    await rpc(adminU.client, 'set_shadows', places([...ids(14, 2, 1, 3, 4, 6, 7, 8, 9, 10, 11, 12), null]))
    await expect(rpc(p[14].client, 'join_season', { p_tournament: january })).rejects.toThrow(/Roi/)
  })
})
