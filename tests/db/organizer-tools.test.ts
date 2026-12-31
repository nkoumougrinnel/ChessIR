/**
 * Outils de l'organisateur : reporter un match au lendemain (postpone_match)
 * et relancer les deux joueurs (nudge_match).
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
const tuesday = dateOf(Date.parse(sunday) + 2 * DAY)
const wednesday = dateOf(Date.parse(sunday) + 3 * DAY)

let adminU: TestUser
let a: TestUser, b: TestUser, c: TestUser
let january: string
let week: string
let match: string
const part = new Map<string, string>()
const users = () => [adminU, a, b, c]

async function round(number: number, date: string) {
  return (await service.from('rounds').insert({ week_id: week, number, play_date: date }).select('id').single()).data!.id as string
}
async function newMatch(roundId: string, white: TestUser, black: TestUser) {
  return (await service.from('matches').insert({ tournament_id: january, round_id: roundId, white_id: part.get(white.id), black_id: part.get(black.id) }).select('id').single()).data!.id as string
}

beforeAll(async () => {
  await resetTournaments()
  adminU = await createUser('Admin Outils', { admin: true })
  ;[a, b, c] = await Promise.all(['Report A', 'Report B', 'Report C'].map((n) => createUser(n)))
  january = (await rpc(adminU.client, 'create_tournament', { p_name: 'Janvier outils', p_bye_points: 3 })) as string
  const { data } = await service.from('participants').insert([a, b, c].map((u) => ({ tournament_id: january, profile_id: u.id, status: 'active' }))).select('id, profile_id')
  for (const row of data!) part.set(row.profile_id, row.id)
  week = (await service.from('weeks').insert({ tournament_id: january, number: 1, start_date: sunday }).select('id').single()).data!.id
  match = await newMatch(await round(2, tuesday), a, b)
})

afterAll(async () => {
  await resetTournaments()
  await deleteUsers(users())
})

describe('outils de l’organisateur', () => {
  it('refuse le report si un des deux joue déjà le lendemain, ou pour un joueur', async () => {
    const other = await newMatch(await round(13, wednesday), c, b)
    await expect(rpc(adminU.client, 'postpone_match', { p_match: match })).rejects.toThrow(/Report B joue déjà/)
    await service.from('matches').delete().eq('id', other)
    await expect(rpc(a.client, 'postpone_match', { p_match: match })).rejects.toThrow()
  })

  it('reporte au lendemain, trace la décision et prévient les deux joueurs', async () => {
    expect(await rpc(adminU.client, 'postpone_match', { p_match: match, p_comment: 'Coupure de courant' })).toBe(wednesday)
    const m = (await service.from('matches').select('round_id, status').eq('id', match).single()).data!
    const r = (await service.from('rounds').select('play_date').eq('id', m.round_id).single()).data!
    expect([r.play_date, m.status]).toEqual([wednesday, 'scheduled'])
    const log = (await service.from('match_results').select('action, comment').eq('match_id', match)).data!
    expect(log).toEqual([{ action: 'admin_postpone', comment: 'Coupure de courant' }])
    for (const u of [a, b]) {
      const n = (await service.from('notifications').select('title, body').eq('profile_id', u.id).eq('type', 'draw_published')).data!
      expect(n).toEqual([{ title: 'Match reporté à demain', body: 'Votre match se joue demain à 22 h. Coupure de courant' }])
    }
  })

  it('garde les confrontations verrouillées en dehors du report', async () => {
    const other = await round(4, dateOf(Date.parse(sunday) + 4 * DAY))
    const { error } = await service.from('matches').update({ round_id: other }).eq('id', match)
    expect(error?.message).toMatch(/verrouillées/)
  })

  it('relance les deux joueurs tant que le match n’a pas de résultat', async () => {
    await rpc(adminU.client, 'nudge_match', { p_match: match })
    for (const u of [a, b]) {
      const n = (await service.from('notifications').select('title').eq('profile_id', u.id).eq('type', 'challenge')).data!
      expect(n).toEqual([{ title: "Votre match n'est pas joué" }])
    }
    await service.from('matches').update({ status: 'validated', result: 'draw', declared_result: 'draw' }).eq('id', match)
    await expect(rpc(adminU.client, 'nudge_match', { p_match: match })).rejects.toThrow(/déjà un résultat/)
    await expect(rpc(adminU.client, 'postpone_match', { p_match: match })).rejects.toThrow(/pas encore joué/)
  })
})
