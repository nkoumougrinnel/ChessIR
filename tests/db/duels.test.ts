/**
 * Le duel pour un masque : choisir son Ombre crée le match (défiant avec les
 * Blancs) ; une victoire du défiant échange les places ; ni note ni points.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
const iso = (ms: number) => new Date(ms).toISOString()
const dateOf = (ms: number) => iso(ms).slice(0, 10)
function next(dow: number) {
  const d = new Date(Date.now() + 2 * DAY)
  while (d.getUTCDay() !== dow) d.setTime(d.getTime() + DAY)
  return dateOf(d.getTime())
}
const wednesday = next(3)
const sunday = dateOf(Date.parse(wednesday) - 3 * DAY)

let adminU: TestUser
let awake: TestUser
const s: Record<number, TestUser> = {}
let january: string
let week: string
const users = () => [adminU, awake, ...Object.values(s)]

const placeOf = async (u: TestUser) =>
  (await service.from('shadows').select('place').eq('tournament_id', january).eq('profile_id', u.id).maybeSingle()).data?.place ?? null
const participant = async (u: TestUser) =>
  (await service.from('participants').select('id, rating').eq('tournament_id', january).eq('profile_id', u.id).single()).data!
const setResult = (matchId: string, result: string | null, status = 'validated') =>
  service.from('matches').update({ status, result, declared_result: result ?? undefined, validated_at: iso(Date.now()) }).eq('id', matchId)

async function openTicket(u: TestUser, kind: string) {
  const { data, error } = await service
    .from('tickets')
    .insert({ tournament_id: january, play_date: wednesday, kind, profile_id: u.id, wins: 3, played: 3, choose_until: iso(Date.now() + DAY) })
    .select('id')
    .single()
  if (error) throw error
  return data.id as string
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Duel', { admin: true })
  awake = await createUser('Éveillé Duel')
  for (let place = 1; place <= 12; place++) s[place] = await createUser(`Duel ${place}`)
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier duel', p_bye_points: 3 })) as string
  await service.from('participants').insert(users().slice(1).map((u) => ({ tournament_id: january, profile_id: u.id, status: 'active', rating: 800 })))
  await service.from('shadows').insert(Object.entries(s).map(([place, u]) => ({ tournament_id: january, place: Number(place), profile_id: u.id })))
  week = (await service.from('weeks').insert({ tournament_id: january, number: 1, start_date: sunday }).select('id').single()).data!.id
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

describe('duel pour un masque', () => {
  let duel: string

  it('choisir son Ombre crée le match du soir, défiant avec les Blancs', async () => {
    const id = await openTicket(s[10], 'inter_low')
    await rpc(s[10].client, 'choose_ticket', { p_ticket: id, p_place: 8 })
    const t = (await service.from('tickets').select('match_id, attacker_place').eq('id', id).single()).data!
    expect(t.attacker_place).toBe(10)
    const m = (await service.from('matches').select('white_id, black_id, stage, status, round_id').eq('id', t.match_id).single()).data!
    expect(m).toMatchObject({ white_id: (await participant(s[10])).id, black_id: (await participant(s[8])).id, stage: 'duel', status: 'scheduled' })
    const round = (await service.from('rounds').select('number, play_date, week_id').eq('id', m.round_id).single()).data!
    expect(round).toEqual({ number: 13, play_date: wednesday, week_id: week })
    const note = (await service.from('notifications').select('link').eq('profile_id', s[8].id).eq('type', 'ticket')).data!
    expect(note).toEqual([{ link: `/matchs/${t.match_id}` }])
    duel = t.match_id
  })

  it('la clôture de la semaine laisse le duel à jouer', async () => {
    await rpc(adminU.client, 'close_week', { p_week: week })
    expect((await service.from('matches').select('status').eq('id', duel).single()).data!.status).toBe('scheduled')
  })

  it('une victoire du défiant échange les places, sans note ni points', async () => {
    await setResult(duel, 'white_win')
    expect([await placeOf(s[10]), await placeOf(s[8])]).toEqual([8, 10])
    expect([(await participant(s[10])).rating, (await participant(s[8])).rating]).toEqual([800, 800])
    const rows = (await service.from('standings').select('profile_id, points, played').in('profile_id', [s[10].id, s[8].id])).data!
    expect(rows.every((r) => r.points === 0 && r.played === 0)).toBe(true)
    const titles = (await service.from('notifications').select('title').eq('profile_id', s[10].id).eq('type', 'result_confirmed')).data!
    expect(titles.map((n) => n.title)).toContain('Tu prends la 8e')
  })

  it('une correction en nulle remet les places', async () => {
    await setResult(duel, 'draw')
    expect([await placeOf(s[10]), await placeOf(s[8])]).toEqual([10, 8])
  })

  it('un Éveillé qui gagne prend la place, l’Ombre redevient Éveillée', async () => {
    const round = (await service.from('rounds').select('id').eq('week_id', week).eq('number', 13).single()).data!.id
    const m = (await service.from('matches').insert({
      tournament_id: january, round_id: round, white_id: (await participant(awake)).id, black_id: (await participant(s[11])).id, stage: 'duel',
    }).select('id').single()).data!.id
    await service.from('tickets').insert({
      tournament_id: january, play_date: wednesday, kind: 'awake', profile_id: awake.id, wins: 2, played: 3, choose_until: iso(Date.now()),
      target_place: 11, target_profile: s[11].id, chosen_at: iso(Date.now()), match_id: m, attacker_place: null,
    })
    await setResult(m, 'black_win')
    expect(await placeOf(awake)).toBeNull()
    await setResult(m, 'white_win')
    expect([await placeOf(awake), await placeOf(s[11])]).toEqual([11, null])
  })
})
