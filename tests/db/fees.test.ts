/**
 * La cotisation : le joueur déclare son paiement (declare_fee), l'organisateur
 * répond « Reçu » ou « Non » (decide_fee). Un joueur ne voit que son paiement
 * et ne peut pas le valider lui-même.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

let adminU: TestUser
let newbie: TestUser // nouveau joueur, en attente
let veteran: TestUser // joueur de décembre, déjà actif
let outsider: TestUser // ne participe pas
let january: string
const users = () => [adminU, newbie, veteran, outsider]

const statusOf = async (u: TestUser) =>
  (await service.from('participants').select('status').eq('tournament_id', january).eq('profile_id', u.id).single()).data?.status

const paymentOf = async (u: TestUser) =>
  (await service.from('fee_payments').select('*').eq('tournament_id', january).eq('profile_id', u.id).maybeSingle()).data

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Cotisation', { admin: true })
  ;[newbie, veteran, outsider] = await Promise.all(['Nouveau Payeur', 'Ancien Payeur', 'Dehors'].map((n) => createUser(n)))
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier cotisation', p_bye_points: 3 })) as string
  const { error } = await service.from('participants').insert([
    { tournament_id: january, profile_id: newbie.id, status: 'pending' },
    { tournament_id: january, profile_id: veteran.id, status: 'active' },
  ])
  if (error) throw error
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

describe('cotisation', () => {
  it('refuse une référence mal écrite, un opérateur inconnu, ou un non-participant', async () => {
    await expect(rpc(newbie.client, 'declare_fee', { p_tournament: january, p_operator: 'mtn', p_reference: '48A1' })).rejects.toThrow(/4 derniers chiffres/)
    await expect(rpc(newbie.client, 'declare_fee', { p_tournament: january, p_operator: 'wave', p_reference: '4821' })).rejects.toThrow(/MTN ou Orange/)
    await expect(rpc(outsider.client, 'declare_fee', { p_tournament: january, p_operator: 'mtn', p_reference: '4821' })).rejects.toThrow(/Participe/)
  })

  it('déclare le paiement et prévient l’organisateur', async () => {
    await rpc(newbie.client, 'declare_fee', { p_tournament: january, p_operator: 'mtn', p_reference: ' 4821 ' })
    expect(await paymentOf(newbie)).toMatchObject({ operator: 'mtn', reference: '4821', status: 'declared' })
    const { data } = await service.from('notifications').select('title').eq('profile_id', adminU.id).eq('type', 'fee')
    expect(data?.length).toBe(1)
  })

  it('un joueur ne lit que son paiement', async () => {
    await rpc(veteran.client, 'declare_fee', { p_tournament: january, p_operator: 'orange', p_reference: '7730' })
    const mine = await newbie.client.from('fee_payments').select('profile_id')
    expect(mine.data?.map((r) => r.profile_id)).toEqual([newbie.id])
    const other = await outsider.client.from('fee_payments').select('profile_id')
    expect(other.data).toEqual([])
    const all = await adminU.client.from('fee_payments').select('profile_id')
    expect(all.data?.length).toBe(2)
  })

  it('un joueur ne peut ni valider son paiement, ni écrire dans la table', async () => {
    await expect(rpc(newbie.client, 'decide_fee', { p_tournament: january, p_profile: newbie.id, p_received: true })).rejects.toThrow(/administrateur/)
    await expect(rpc(newbie.client, 'set_fee_paid_by_hand', { p_tournament: january, p_profile: newbie.id, p_paid: true })).rejects.toThrow(/administrateur/)
    await expect(rpc(newbie.client, 'fee_mark_paid', { p_tournament: january, p_profile: newbie.id })).rejects.toThrow()
    await newbie.client.from('fee_payments').update({ status: 'paid' }).eq('profile_id', newbie.id)
    await newbie.client.from('fee_payments').insert({ tournament_id: january, profile_id: newbie.id, status: 'paid' })
    expect((await paymentOf(newbie))?.status).toBe('declared')
    expect(await statusOf(newbie)).toBe('pending')
  })

  it('« Non » prévient le joueur, qui corrige et renvoie', async () => {
    await rpc(adminU.client, 'decide_fee', { p_tournament: january, p_profile: newbie.id, p_received: false })
    expect((await paymentOf(newbie))?.status).toBe('refused')
    expect(await statusOf(newbie)).toBe('pending')
    const { data } = await service.from('notifications').select('title').eq('profile_id', newbie.id).eq('type', 'fee')
    expect(data?.map((n) => n.title)).toContain('Paiement introuvable')

    await rpc(newbie.client, 'declare_fee', { p_tournament: january, p_operator: 'mtn', p_reference: '4812' })
    expect(await paymentOf(newbie)).toMatchObject({ reference: '4812', status: 'declared', decided_at: null })
  })

  it('« Reçu » règle la cotisation et fait entrer le nouveau joueur au tirage', async () => {
    await rpc(adminU.client, 'decide_fee', { p_tournament: january, p_profile: newbie.id, p_received: true })
    expect((await paymentOf(newbie))?.status).toBe('paid')
    expect(await statusOf(newbie)).toBe('active')
    await expect(rpc(newbie.client, 'declare_fee', { p_tournament: january, p_operator: 'mtn', p_reference: '1111' })).rejects.toThrow(/déjà réglée/)
    await expect(rpc(adminU.client, 'decide_fee', { p_tournament: january, p_profile: newbie.id, p_received: false })).rejects.toThrow(/Aucun paiement/)
  })

  it('marquer payé à la main, l’annuler, et rappeler seulement ceux qui n’ont pas payé', async () => {
    await service.from('fee_payments').delete().eq('profile_id', veteran.id)
    expect(await rpc(adminU.client, 'remind_unpaid_fees', { p_tournament: january })).toBe(1)
    await rpc(adminU.client, 'set_fee_paid_by_hand', { p_tournament: january, p_profile: veteran.id, p_paid: true })
    expect(await paymentOf(veteran)).toMatchObject({ status: 'paid', operator: null, reference: null })
    expect(await rpc(adminU.client, 'remind_unpaid_fees', { p_tournament: january })).toBe(0)
    await rpc(adminU.client, 'set_fee_paid_by_hand', { p_tournament: january, p_profile: veteran.id, p_paid: false })
    expect(await paymentOf(veteran)).toBeNull()
    expect(await statusOf(veteran)).toBe('active')
  })

  it('seul le super admin règle les numéros de réception, normalisés', async () => {
    await expect(rpc(newbie.client, 'set_app_setting', { p_key: 'fee_mtn_number', p_value: '677123456' })).rejects.toThrow(/administrateur/)
    await expect(rpc(adminU.client, 'set_app_setting', { p_key: 'fee_mtn_number', p_value: '677123456' })).rejects.toThrow(/super admin/)
    await service.from('profiles').update({ is_super_admin: true }).eq('id', adminU.id)
    await expect(rpc(adminU.client, 'set_app_setting', { p_key: 'fee_mtn_number', p_value: '12' })).rejects.toThrow(/invalide/)
    await rpc(adminU.client, 'set_app_setting', { p_key: 'fee_orange_number', p_value: '6 99 00 11 22' })
    const { data } = await service.from('app_settings').select('value').eq('key', 'fee_orange_number').single()
    expect(data?.value).toBe('+237699001122')
    await service.from('app_settings').delete().in('key', ['fee_mtn_number', 'fee_orange_number'])
    await service.from('profiles').update({ is_super_admin: false }).eq('id', adminU.id)
  })
})
