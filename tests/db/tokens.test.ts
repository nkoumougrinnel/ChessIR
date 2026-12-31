/**
 * Le carnet de jetons : +1 à l'heure, +2 victoire, +3 toutes les 3 victoires
 * de suite, corrections quand le résultat change, rien avant tokens_start.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
const dateOf = (ms: number) => new Date(ms).toISOString().slice(0, 10)
function nextSunday() {
  const d = new Date(Date.now() + 2 * DAY)
  while (d.getUTCDay() !== 0) d.setTime(d.getTime() + DAY)
  return dateOf(d.getTime())
}
const sunday = nextSunday()
const day = (n: number) => dateOf(Date.parse(sunday) + n * DAY)
/** 22 h à Yaoundé (UTC+1) : à l'heure. */
const onTime = (date: string) => `${date}T21:00:00Z`

let adminU: TestUser
let a: TestUser, b: TestUser
let january: string
let week: string
let previousStart: string | null = null
const part = new Map<string, string>()

async function play(n: number, date: string, result: 'white_win' | 'black_win' | 'draw', declaredAt: string | null) {
  const round = (await service.from('rounds').insert({ week_id: week, number: n, play_date: date }).select('id').single()).data!.id
  const id = (await service.from('matches').insert({ tournament_id: january, round_id: round, white_id: part.get(a.id), black_id: part.get(b.id) }).select('id').single()).data!.id as string
  await service.from('matches').update({ status: 'validated', result, declared_result: result, declared_at: declaredAt, validated_at: new Date().toISOString() }).eq('id', id)
  return id
}
async function moves(u: TestUser, match?: string) {
  let q = service.from('token_moves').select('amount, reason, label').eq('profile_id', u.id).order('id')
  if (match) q = q.eq('match_id', match)
  return (await q).data!
}

beforeAll(async () => {
  await resetTournaments()
  previousStart = (await service.from('app_settings').select('value').eq('key', 'tokens_start').maybeSingle()).data?.value ?? null
  await service.from('app_settings').upsert({ key: 'tokens_start', value: day(1) })
  adminU = await createUser('Admin Jetons', { admin: true })
  ;[a, b] = await Promise.all(['Jeton A', 'Jeton B'].map((n) => createUser(n)))
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier jetons', p_bye_points: 3 })) as string
  const { data } = await service.from('participants').insert([a, b].map((u) => ({ tournament_id: january, profile_id: u.id, status: 'active' }))).select('id, profile_id')
  for (const row of data!) part.set(row.profile_id, row.id)
  week = (await service.from('weeks').insert({ tournament_id: january, number: 1, start_date: sunday }).select('id').single()).data!.id
})

afterAll(async () => {
  await resetTournaments()
  if (previousStart) await service.from('app_settings').upsert({ key: 'tokens_start', value: previousStart })
  await deleteUsers([adminU, a, b])
})

describe('carnet de jetons', () => {
  it('ne rapporte rien avant le début des jetons', async () => {
    const m = await play(1, day(0), 'white_win', onTime(day(0)))
    expect(await moves(a, m)).toEqual([])
  })

  it('donne +1 aux deux joueurs à l’heure et +2 au gagnant', async () => {
    const m = await play(2, day(2), 'white_win', onTime(day(2)))
    expect(await moves(a, m)).toEqual([
      { amount: 1, reason: 'on_time', label: "Match joué à l'heure" },
      { amount: 2, reason: 'win', label: 'Victoire contre Jeton B' },
    ])
    expect(await moves(b, m)).toEqual([{ amount: 1, reason: 'on_time', label: "Match joué à l'heure" }])
  })

  it('ne compte pas « à l’heure » une décision de l’organisateur ou un résultat après 22 h 45', async () => {
    const m = await play(3, day(3), 'white_win', null)
    expect((await moves(a, m)).map((x) => x.reason)).toEqual(['win'])
    const late = await play(4, day(4), 'draw', `${day(4)}T22:00:00Z`)
    expect(await moves(a, late)).toEqual([])
  })

  it('donne +3 à la troisième victoire de suite (la nulle a coupé la série)', async () => {
    await play(5, day(5), 'white_win', onTime(day(5)))
    await play(6, day(6), 'white_win', onTime(day(6)))
    const third = await play(7, day(7), 'white_win', onTime(day(7)))
    expect((await moves(a, third)).map((x) => x.amount)).toEqual([1, 2, 3])
  })

  it('corrige quand l’organisateur remet un match à jouer', async () => {
    const m = await play(8, day(8), 'white_win', onTime(day(8)))
    await rpc(adminU.client, 'admin_resolve_match', { p_match: m, p_action: 'reset', p_result: null, p_comment: 'Erreur' })
    const rows = await moves(a, m)
    expect(rows.reduce((s, x) => s + x.amount, 0)).toBe(0)
    expect(rows.find((x) => x.amount === -2)?.label).toBe('Correction : victoire contre Jeton B')
  })

  it('montre à chacun son solde et seulement ses lignes', async () => {
    const total = (await moves(a)).reduce((s, x) => s + x.amount, 0)
    expect(await rpc(a.client, 'my_tokens', {})).toBe(total)
    expect((await b.client.from('token_moves').select('profile_id')).data!.every((r) => r.profile_id === b.id)).toBe(true)
    const { error } = await a.client.from('token_moves').insert({ profile_id: a.id, amount: 100, reason: 'win', label: 'Triche' })
    expect(error).not.toBeNull()
  })
})
