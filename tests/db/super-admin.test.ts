/**
 * Super admin (01/01) : lui seul nomme ou retire un admin et supprime un compte ;
 * jamais le sien ni celui d'un autre super admin ; un compte qui a joué reste.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

let boss: TestUser, orga: TestUser, player: TestUser, twin: TestUser, other: TestUser
let t: string

const roleOf = async (u: TestUser) => (await service.from('profiles').select('role').eq('id', u.id).single()).data!.role
const exists = async (id: string) => (await service.from('profiles').select('id').eq('id', id).maybeSingle()).data !== null

beforeAll(async () => {
  await resetTournaments()
  ;[boss, orga, player, twin, other] = await Promise.all([
    createUser('Super Admin', { admin: true }),
    createUser('Orga Simple', { admin: true }),
    createUser('Joueur Ancien'),
    createUser('Joueur Doublon'),
    createUser('Autre Super'),
  ])
  await service.from('profiles').update({ is_super_admin: true }).in('id', [boss.id, other.id])
  t = (await rpc(boss.client, 'create_tournament', { p_name: 'Décembre super admin', p_bye_points: 3 })) as string
  await service.from('participants').insert({ tournament_id: t, profile_id: player.id, status: 'active', rating: 1500 })
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers([boss, orga, player, other].filter(Boolean))
})

describe('nommer et retirer un admin', () => {
  it('le super admin nomme puis retire un admin', async () => {
    await rpc(boss.client, 'set_admin', { p_profile: twin.id, p_admin: true })
    expect(await roleOf(twin)).toBe('admin')
    await rpc(boss.client, 'set_admin', { p_profile: twin.id, p_admin: false })
    expect(await roleOf(twin)).toBe('participant')
  })

  it('un admin simple ne peut rien changer', async () => {
    await expect(rpc(orga.client, 'set_admin', { p_profile: twin.id, p_admin: true })).rejects.toThrow(/super admin/)
    await expect(rpc(player.client, 'set_admin', { p_profile: player.id, p_admin: true })).rejects.toThrow(/super admin/)
    expect(await roleOf(player)).toBe('participant')
  })

  it('jamais sur son propre compte ni sur un autre super admin', async () => {
    await expect(rpc(boss.client, 'set_admin', { p_profile: boss.id, p_admin: false })).rejects.toThrow(/propre compte/)
    await expect(rpc(boss.client, 'set_admin', { p_profile: other.id, p_admin: false })).rejects.toThrow(/super admin/)
  })

  it('personne ne se donne le titre de super admin', async () => {
    const { error } = await orga.client.from('profiles').update({ is_super_admin: true }).eq('id', orga.id)
    expect(error).not.toBeNull()
    expect((await service.from('profiles').select('is_super_admin').eq('id', orga.id).single()).data!.is_super_admin).toBe(false)
  })
})

describe('supprimer un compte', () => {
  it('refuse un compte qui a joué une saison', async () => {
    await expect(rpc(boss.client, 'delete_account', { p_profile: player.id })).rejects.toThrow(/déjà joué une saison/)
    expect(await exists(player.id)).toBe(true)
  })

  it('un admin simple ne supprime rien', async () => {
    await expect(rpc(orga.client, 'delete_account', { p_profile: twin.id })).rejects.toThrow(/super admin/)
    expect(await exists(twin.id)).toBe(true)
  })

  it('jamais son propre compte ni celui d’un autre super admin', async () => {
    await expect(rpc(boss.client, 'delete_account', { p_profile: boss.id })).rejects.toThrow(/propre compte/)
    await expect(rpc(boss.client, 'delete_account', { p_profile: other.id })).rejects.toThrow(/super admin/)
  })

  it('supprime un doublon qui n’a jamais joué, compte et profil', async () => {
    await rpc(boss.client, 'delete_account', { p_profile: twin.id })
    expect(await exists(twin.id)).toBe(false)
    expect((await service.auth.admin.getUserById(twin.id)).data.user).toBeNull()
  })
})
