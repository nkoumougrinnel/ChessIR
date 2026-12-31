/**
 * Choisir son Ombre avec un ticket : cibles possibles (ticket_targets), choix
 * (choose_ticket, le premier qui choisit l'obtient) et duels du soir (night_duels).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
const HOUR = 3_600_000
const iso = (ms: number) => new Date(ms).toISOString()
const dateOf = (ms: number) => iso(ms).slice(0, 10)
/** Le prochain jour de la semaine donné, au moins dans 2 jours. */
function next(dow: number) {
  const d = new Date(Date.now() + 2 * DAY)
  while (d.getUTCDay() !== dow) d.setTime(d.getTime() + DAY)
  return dateOf(d.getTime())
}
const wednesday = next(3)
const saturday = next(6)

let adminU: TestUser
const s: Record<number, TestUser> = {}
let e1: TestUser
let e2: TestUser
let january: string
const users = () => [adminU, e1, e2, ...Object.values(s)]

async function ticket(u: TestUser, kind: string, date: string, until = Date.now() + DAY, extra: Record<string, unknown> = {}) {
  const { data, error } = await service
    .from('tickets')
    .insert({ tournament_id: january, play_date: date, kind, profile_id: u.id, wins: 3, played: 3, choose_until: iso(until), ...extra })
    .select('id')
    .single()
  if (error) throw error
  return data.id as string
}
const choose = (u: TestUser, id: string, place: number) => rpc(u.client, 'choose_ticket', { p_ticket: id, p_place: place })
type Target = { place: number; available: boolean; reason: string | null }
const targets = async (u: TestUser, id: string) => (await rpc(u.client, 'ticket_targets', { p_ticket: id })) as Target[]

let t10: string, t11: string, t5: string, t4: string, t8: string

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Choix', { admin: true })
  for (let place = 1; place <= 12; place++) s[place] = await createUser(`Ombre ${place}`)
  ;[e1, e2] = await Promise.all([createUser('Éveillé Un'), createUser('Éveillé Deux')])
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier choix', p_bye_points: 3 })) as string
  await service.from('participants').insert(users().slice(1).map((u) => ({ tournament_id: january, profile_id: u.id, status: 'active' })))
  await service.from('shadows').insert(Object.entries(s).map(([place, u]) => ({ tournament_id: january, place: Number(place), profile_id: u.id })))
  // La semaine du mercredi (elle commence le dimanche) : le duel choisi y devient un match.
  await service.from('weeks').insert({ tournament_id: january, number: 1, start_date: dateOf(Date.parse(wednesday) - 3 * DAY) })
  t10 = await ticket(s[10], 'inter_low', wednesday)
  t11 = await ticket(s[11], 'inter_low', wednesday)
  t5 = await ticket(s[5], 'inter_high', wednesday)
  t4 = await ticket(s[4], 'inter_high', wednesday)
  t8 = await ticket(s[8], 'inter_low', wednesday)
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

describe('choisir son Ombre', () => {
  it('donne les places visées par le ticket, libres ou non', async () => {
    expect((await targets(s[10], t10)).map((t) => [t.place, t.reason])).toEqual([[7, null], [8, 'attacking'], [9, null]])
    expect((await targets(s[5], t5)).map((t) => [t.place, t.reason])).toEqual([[2, null], [3, null], [4, 'attacking']])
    await expect(rpc(s[11].client, 'ticket_targets', { p_ticket: t10 })).rejects.toThrow(/introuvable/)
  })

  it('le premier qui choisit obtient l’Ombre, et la cible est prévenue', async () => {
    await choose(s[10], t10, 9)
    await expect(choose(s[11], t11, 9)).rejects.toThrow(/juste avant toi/)
    await expect(choose(s[11], t11, 10)).rejects.toThrow(/ne permet pas/)
    await expect(choose(s[11], t11, 8)).rejects.toThrow(/attaque ce soir/)
    await expect(choose(s[10], t10, 7)).rejects.toThrow(/déjà choisi/)
    const note = (await service.from('notifications').select('title, link').eq('profile_id', s[9].id).eq('type', 'ticket')).data!
    const duel = (await service.from('tickets').select('match_id').eq('id', t10).single()).data!.match_id
    expect(note).toEqual([{ title: 'Ombre 10 te défie', link: `/matchs/${duel}` }])
  })

  it('un joueur déjà défié ne peut plus attaquer', async () => {
    await choose(s[8], t8, 7)
    const t9 = await ticket(s[9], 'inter_low', wednesday)
    await expect(choose(s[9], t9, 8)).rejects.toThrow(/déjà défié/)
  })

  it('refuse un ticket expiré, et un Éveillé avant 10 h', async () => {
    const old = await ticket(s[12], 'inter_low', wednesday, Date.now() - HOUR)
    await expect(choose(s[12], old, 7)).rejects.toThrow(/expiré/)
    const awake = await ticket(e1, 'awake', saturday)
    await expect(choose(e1, awake, 10)).rejects.toThrow(/10 h/)
  })

  it('montre les duels du soir, ceux des Éveillés seulement à midi', async () => {
    const wed = (await rpc(e1.client, 'night_duels', { p_tournament: january, p_date: wednesday })) as Array<{ target_place: number }>
    expect(wed.map((d) => d.target_place)).toEqual([7, 9])
    // Un Éveillé a déjà choisi pour samedi : caché avant midi, sauf pour lui et sa cible.
    await ticket(e2, 'awake', saturday, Date.now() + DAY, { target_place: 11, target_profile: s[11].id, chosen_at: iso(Date.now()) })
    const duelsFor = async (u: TestUser) => ((await rpc(u.client, 'night_duels', { p_tournament: january, p_date: saturday })) as unknown[]).length
    expect(await duelsFor(e1)).toBe(0)
    expect(await duelsFor(e2)).toBe(1)
    expect(await duelsFor(s[11])).toBe(1)
    expect(await duelsFor(adminU)).toBe(1)
  })
})
