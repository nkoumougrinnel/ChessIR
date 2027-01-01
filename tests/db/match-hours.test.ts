/**
 * L'heure des matchs (01/01) : réglable par l'organisateur, elle vaut dès le prochain tirage ;
 * le jeton « joué à l'heure » suit la limite du soir.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
const dateOf = (ms: number) => new Date(ms).toISOString().slice(0, 10)
function lastSunday() {
  const d = new Date(Date.now() - 5 * DAY)
  while (d.getUTCDay() !== 0) d.setTime(d.getTime() - DAY)
  return dateOf(d.getTime())
}
const start = lastSunday()
const day = (n: number) => dateOf(Date.parse(start) + n * DAY)

let adminU: TestUser, a: TestUser, b: TestUser
let t: string
let week: string
let previousStart: string | null = null
const part = new Map<string, string>()

async function round(n: number) {
  return (await service.from('rounds').insert({ week_id: week, number: n, play_date: day(n) }).select('id, start_minutes, deadline_minutes').single()).data!
}
/** Un match déclaré à l'heure locale donnée (Douala, UTC+1), puis validé. */
async function declaredAt(roundId: string, playDate: string, localHour: string) {
  const at = new Date(`${playDate}T${localHour}:00+01:00`).toISOString()
  const id = (await service.from('matches').insert({ tournament_id: t, round_id: roundId, white_id: part.get(a.id), black_id: part.get(b.id) }).select('id').single()).data!.id
  await service.from('matches').update({ status: 'validated', result: 'draw', declared_result: 'draw', declared_by: a.id, declared_at: at, validated_at: at }).eq('id', id)
  return (await service.from('token_moves').select('reason').eq('match_id', id).eq('reason', 'on_time')).data!.length > 0
}

beforeAll(async () => {
  await resetTournaments()
  previousStart = (await service.from('app_settings').select('value').eq('key', 'tokens_start').maybeSingle()).data?.value ?? null
  await service.from('app_settings').upsert({ key: 'tokens_start', value: start })
  adminU = await createUser('Admin Heure', { admin: true })
  ;[a, b] = await Promise.all(['Heure A', 'Heure B'].map((n) => createUser(n)))
  t = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier heure', p_bye_points: 3 })) as string
  await service.from('tournaments').update({ status: 'active', timezone: 'Africa/Douala' }).eq('id', t)
  const { data } = await service.from('participants').insert([a, b].map((u) => ({ tournament_id: t, profile_id: u.id, status: 'active', rating: 1500 }))).select('id, profile_id')
  for (const row of data!) part.set(row.profile_id, row.id)
  week = (await service.from('weeks').insert({ tournament_id: t, number: 1, start_date: start }).select('id').single()).data!.id
})

afterAll(async () => {
  await service.from('app_settings').delete().in('key', ['match_start', 'match_deadline'])
  await resetTournaments()
  if (previousStart) await service.from('app_settings').upsert({ key: 'tokens_start', value: previousStart })
  await deleteUsers([adminU, a, b])
})

describe('l’heure des matchs', () => {
  it('seul l’organisateur la change, avec une limite après l’heure', async () => {
    await expect(rpc(a.client, 'set_match_hours', { p_start: '21:00', p_deadline: '21:45' })).rejects.toThrow()
    await expect(rpc(adminU.client, 'set_match_hours', { p_start: '21:00', p_deadline: '20:30' })).rejects.toThrow(/limite/)
    await expect(rpc(adminU.client, 'set_match_hours', { p_start: '21h', p_deadline: '22:00' })).rejects.toThrow(/invalide/)
  })

  it('vaut dès le prochain tirage : les soirs publiés gardent la leur', async () => {
    const before = await round(1)
    expect([before.start_minutes, before.deadline_minutes]).toEqual([1320, 1365])
    await rpc(adminU.client, 'set_match_hours', { p_start: '20:00', p_deadline: '20:45' })
    const after = await round(2)
    expect([after.start_minutes, after.deadline_minutes]).toEqual([1200, 1245])
    expect((await service.from('rounds').select('start_minutes').eq('id', before.id).single()).data!.start_minutes).toBe(1320)
    const { data } = await service.from('notifications').select('body').eq('profile_id', a.id).order('created_at', { ascending: false }).limit(1)
    expect(data![0].body).toBe('Dès le prochain tirage : 20 h, limite 20 h 45.')
  })

  it('le jeton « joué à l’heure » suit la limite du soir', async () => {
    const { data: rounds } = await service.from('rounds').select('id, number, play_date').eq('week_id', week).order('number')
    const old = rounds!.find((r) => r.number === 1)!
    const fresh = rounds!.find((r) => r.number === 2)!
    expect(await declaredAt(old.id, old.play_date, '22:30')).toBe(true) // limite 22 h 45
    expect(await declaredAt(fresh.id, fresh.play_date, '20:30')).toBe(true) // limite 20 h 45
    expect(await declaredAt(fresh.id, fresh.play_date, '22:30')).toBe(false)
  })
})
