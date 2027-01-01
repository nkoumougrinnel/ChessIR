/**
 * Déclarer (01/01) : le lien Chess.com est facultatif, vérifié par le serveur, et gardé sur le match.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createUser, deleteUsers, resetTournaments, rpc, service, type TestUser } from './helpers'

const DAY = 86_400_000
function sundayBefore(days: number) {
  const d = new Date(Date.now() - days * DAY)
  while (d.getUTCDay() !== 0) d.setTime(d.getTime() - DAY)
  return d.toISOString().slice(0, 10)
}

let adminU: TestUser, a: TestUser, b: TestUser
let t: string, round: string
const part = new Map<string, string>()
const newMatch = async () =>
  (await service.from('matches').insert({ tournament_id: t, round_id: round, white_id: part.get(a.id), black_id: part.get(b.id) }).select('id').single()).data!.id
const linkOf = async (id: string) => (await service.from('matches').select('declared_link, status').eq('id', id).single()).data!

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Lien', { admin: true })
  ;[a, b] = await Promise.all(['Lien A', 'Lien B'].map((n) => createUser(n)))
  t = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier lien', p_bye_points: 3 })) as string
  const { data } = await service.from('participants').insert([a, b].map((u) => ({ tournament_id: t, profile_id: u.id, status: 'active', rating: 1500 }))).select('id, profile_id')
  for (const row of data!) part.set(row.profile_id, row.id)
  const week = (await service.from('weeks').insert({ tournament_id: t, number: 1, start_date: sundayBefore(0), status: 'active' }).select('id').single()).data!.id
  round = (await service.from('rounds').insert({ week_id: week, number: 1, play_date: sundayBefore(0) }).select('id').single()).data!.id
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers([adminU, a, b])
})

describe('le lien de la partie', () => {
  it('se déclare sans lien, comme avant', async () => {
    const m = await newMatch()
    await rpc(a.client, 'declare_result', { p_match: m, p_result: 'white_win' })
    expect(await linkOf(m)).toEqual({ declared_link: null, status: 'pending' })
  })

  it('garde un lien Chess.com', async () => {
    const m = await newMatch()
    const url = 'https://www.chess.com/game/live/123456789'
    await rpc(a.client, 'declare_result', { p_match: m, p_result: 'draw', p_link: `  ${url} ` })
    expect(await linkOf(m)).toEqual({ declared_link: url, status: 'pending' })
  })

  it('refuse un autre lien, sans rien déclarer', async () => {
    const m = await newMatch()
    await expect(rpc(a.client, 'declare_result', { p_match: m, p_result: 'draw', p_link: 'https://lichess.org/abc' })).rejects.toThrow(/partie Chess.com/)
    expect(await linkOf(m)).toEqual({ declared_link: null, status: 'scheduled' })
  })
})
