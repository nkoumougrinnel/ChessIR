/** « Mot de passe oublié » : le numéro de l'organisateur se lit sans être connecté, et seulement lui. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anonClient, createUser, deleteUsers, rpc, service, type TestUser } from './helpers'

let adminU: TestUser
const anon = anonClient()

beforeAll(async () => {
  adminU = await createUser('Admin Contact', { admin: true })
})

afterAll(async () => {
  await service.from('app_settings').delete().eq('key', 'organizer_whatsapp')
  await deleteUsers([adminU])
})

describe('joindre l’organisateur', () => {
  it('renvoie rien tant que le numéro n’est pas saisi', async () => {
    await service.from('app_settings').delete().eq('key', 'organizer_whatsapp')
    expect(await rpc(anon, 'organizer_contact', {})).toBeNull()
  })

  it('donne le numéro à un visiteur déconnecté, sans ouvrir les autres réglages', async () => {
    await rpc(adminU.client, 'set_app_setting', { p_key: 'organizer_whatsapp', p_value: '6 99 00 00 01' })
    expect(await rpc(anon, 'organizer_contact', {})).toBe('+237699000001')
    expect((await anon.from('app_settings').select('key')).data ?? []).toEqual([])
  })
})
