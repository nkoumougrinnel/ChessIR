/**
 * Décisions de l'organisateur sur un joueur : suspendre (raison obligatoire,
 * masque perdu, résultats gardés), réintégrer, tracer un changement de pseudo.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

let adminU: TestUser
let ombre: TestUser, autre: TestUser
let january: string
const part = new Map<string, string>()
const users = () => [adminU, ombre, autre]

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Décisions', { admin: true })
  ;[ombre, autre] = await Promise.all(['Ombre Suspendue', 'Autre Joueur'].map((n) => createUser(n)))
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier décisions', p_bye_points: 3 })) as string
  const { data } = await service.from('participants').insert([ombre, autre].map((u) => ({ tournament_id: january, profile_id: u.id, status: 'active' }))).select('id, profile_id')
  for (const row of data!) part.set(row.profile_id, row.id)
  await service.from('shadows').insert({ tournament_id: january, place: 7, profile_id: ombre.id })
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

describe('suspendre et réintégrer', () => {
  it('refuse sans raison, ou pour un joueur', async () => {
    await expect(rpc(adminU.client, 'suspend_participant', { p_participant: part.get(ombre.id), p_reason: ' ' })).rejects.toThrow(/raison/)
    await expect(rpc(autre.client, 'suspend_participant', { p_participant: part.get(ombre.id), p_reason: 'Absent' })).rejects.toThrow()
  })

  it('suspend, retire le masque, trace et prévient le joueur', async () => {
    await rpc(adminU.client, 'suspend_participant', { p_participant: part.get(ombre.id), p_reason: 'Absent trois soirs' })
    const p = (await service.from('participants').select('status').eq('id', part.get(ombre.id)!).single()).data!
    expect(p.status).toBe('suspended')
    const { data: mask } = await service.from('shadows').select('place').eq('tournament_id', january).eq('profile_id', ombre.id)
    expect(mask).toEqual([])
    const { data: seen } = await ombre.client.from('organizer_decisions').select('kind, comment, detail')
    expect(seen).toEqual([{ kind: 'suspend', comment: 'Absent trois soirs', detail: '7' }])
    const { data: n } = await service.from('notifications').select('type, body').eq('profile_id', ombre.id)
    expect(n![0].type).toBe('decision')
    expect(n![0].body).toMatch(/masque.*Absent trois soirs/)
  })

  it('un autre joueur ne lit pas cette décision', async () => {
    const { data } = await autre.client.from('organizer_decisions').select('id')
    expect(data).toEqual([])
  })

  it('réintègre sans rendre le masque', async () => {
    await rpc(adminU.client, 'reinstate_participant', { p_participant: part.get(ombre.id) })
    const p = (await service.from('participants').select('status').eq('id', part.get(ombre.id)!).single()).data!
    expect(p.status).toBe('active')
    const { data: mask } = await service.from('shadows').select('place').eq('profile_id', ombre.id)
    expect(mask).toEqual([])
    await expect(rpc(adminU.client, 'reinstate_participant', { p_participant: part.get(ombre.id) })).rejects.toThrow(/pas suspendu/)
  })
})

describe('changement de pseudo', () => {
  it('trace l’ancien pseudo et la raison', async () => {
    await service.from('profiles').update({ chesscom_username: 'nouveau_pseudo' }).eq('id', autre.id)
    await rpc(adminU.client, 'record_username_change', { p_profile: autre.id, p_old: 'ancien_pseudo', p_reason: 'Ancien compte fermé' })
    const { data } = await autre.client.from('organizer_decisions').select('kind, comment, detail')
    expect(data).toEqual([{ kind: 'chesscom_username', comment: 'Ancien compte fermé', detail: 'ancien_pseudo' }])
    await expect(rpc(adminU.client, 'record_username_change', { p_profile: autre.id, p_old: 'nouveau_pseudo', p_reason: 'Rien' })).rejects.toThrow(/pas changé/)
  })
})
